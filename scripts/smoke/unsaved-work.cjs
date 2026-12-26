// Exercise Electron's native close requests in the disposable smoke window.
module.exports = async function (win, helpers) {
	const { app, ipcMain } = require('electron')
	const { once } = require('node:events')
	const assert = require('node:assert/strict')
	const path = require('node:path').join(app.getPath('userData'), 'test.bbmodel')
	const run = code => win.webContents.executeJavaScript(code)
	await run(`(() => {
		const { createProject } = (${helpers})()
		createProject()
		Project.saved = false
		createProject()
		Project.saved = true
	})()`)

	async function expectPrompt(count) {
		for (let attempt = 0; attempt < 100; attempt++) {
			const rows = await run("Dialog.open?.id === 'close' && Dialog.open.object.querySelectorAll('.unsaved_model').length")
			if (rows === count) return
			await new Promise(resolve => setTimeout(resolve, 10))
		}
		throw Error('Expected close dialog with ' + count + ' unsaved projects')
	}

	async function prompt(request) {
		const prevented = once(win.webContents, 'will-prevent-unload')
		request()
		await prevented
		await expectPrompt(1)
	}

	const prematureClose = () => {
		console.error('Window closed without permission')
		app.exit(1)
	}
	win.on('closed', prematureClose)
	await prompt(() => app.quit())
	const canceled = once(ipcMain, 'window-close-canceled')
	await run('Dialog.open.cancel()')
	await canceled
	await prompt(() => win.close())
	// Simulate canceling the file picker without opening a native panel.
	const incomplete = once(ipcMain, 'window-close-canceled')
	await run(`(() => {
		const save = BarItems.export_over.click
		BarItems.export_over.click = async () => {}
		Dialog.open.close(0)
		BarItems.export_over.click = save
	})()`)
	await incomplete
	// A rejected save must not remove the recovery copy or close the window.
	await run(`(async () => {
		Project.save_path = ${JSON.stringify(path)}
		await AutoBackup.backupOpenProject()
	})()`)
	await prompt(() => win.close())
	const rejected = once(ipcMain, 'window-close-canceled')
	await run(`(() => {
		const write = Codecs.project.write
		Codecs.project.write = () => {
			Codecs.project.write = write
			throw Error('Simulated write failure')
		}
		Dialog.open.close(0)
	})()`)
	await rejected
	assert.ok(await run('!Project.saved && AutoBackup.hasBackups()'))
	// The normal menu save has written the file but has not yet completed.
	await run(`(async () => {
		const write = Codecs.project.write
		Codecs.project.write = function(...args) {
			Codecs.project.write = write
			write.apply(this, args)
			return new Promise(resolve => window.finishSave = resolve)
		}
		BarItems.save_project.trigger()
	})()`)
	assert.ok(JSON.parse(require('node:fs').readFileSync(path, 'utf8')).meta)
	const prevented = once(win.webContents, 'will-prevent-unload')
	win.close()
	await prevented
	await run('Project.saved = false')
	await new Promise(resolve => setTimeout(resolve, 250))
	assert.equal(await run("Dialog.open?.id === 'close'"), false)
	await run('Project.saved = true; window.finishSave()')
	await expectPrompt(1)
	await prompt(() => win.close())
	// A newer edit to the same project invalidates the old discard decision.
	await run('Project.saved = false; Dialog.open.close(1)')
	await expectPrompt(1)
	// Discard must not cover edits to a project absent from the first prompt.
	await run('ModelProject.all.find(p => p.saved).saved = false; Dialog.open.close(1)')
	await expectPrompt(2)

	// Save All writes both projects. A failed recovery transaction vetoes close.
	const failed = once(ipcMain, 'window-close-canceled')
	await run(`(() => {
		ModelProject.all.find(p => p !== Project).save_path = ${JSON.stringify(path + '.second.bbmodel')}
		const remove = AutoBackup.removeProjectBackups
		AutoBackup.removeProjectBackups = async () => {
			AutoBackup.removeProjectBackups = remove
			throw Error('Simulated cleanup failure')
		}
		Dialog.open.close(0)
	})()`)
	await failed
	assert.ok(await run('ModelProject.all.every(p => p.saved) && AutoBackup.hasBackups()'))
	assert.ok(JSON.parse(require('node:fs').readFileSync(path + '.second.bbmodel', 'utf8')).meta)

	// A successful discard waits for cleanup and preserves another window's data.
	await run(`(async () => {
		Project.saved = false
		const tx = AutoBackup.db.transaction('projects', 'readwrite')
		tx.objectStore('projects').put({uuid: 'other-window'})
		const remove = AutoBackup.removeProjectBackups
		AutoBackup.removeProjectBackups = async ids => {
			await remove(ids)
			const store = AutoBackup.db.transaction('projects').objectStore('projects')
			const keys = await new Promise(resolve => store.getAllKeys().onsuccess = e => resolve(e.target.result))
			window.remaining = keys
			await new Promise(resolve => window.finishCleanup = resolve)
		}
	})()`)
	await prompt(() => win.close())
	await run('Dialog.open.close(1)')
	for (let attempt = 0; attempt < 100 && !await run('!!window.finishCleanup'); attempt++) {
		await new Promise(resolve => setTimeout(resolve, 10))
	}
	assert.deepEqual(await run('window.remaining'), ['other-window'])
	win.off('closed', prematureClose)
	const closed = once(win, 'closed')
	await run('window.finishCleanup()')
	await closed
}
