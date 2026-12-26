module.exports = async function (win, helpers) {
	const { app } = require('electron')
	const fs = require('node:fs')
	const assert = require('node:assert/strict')
	const base = require('node:path').join(app.getPath('userData'), 'test.v1')
	const run = code => win.webContents.executeJavaScript(code)
	const read = suffix => JSON.parse(fs.readFileSync(base + suffix, 'utf8'))
	async function until(check) {
		for (let i = 0; i < 200; i++) {
			if (await check()) return
			await new Promise(resolve => setTimeout(resolve, 10))
		}
		throw Error('Timed out waiting for ' + check)
	}
	await run(`(() => {
		const {createAnimation, createProject, check} = (${helpers})()
		const {group, bone} = createAnimation({name: 'walk', length: 1})
		bone.createKeyframe({x: 0}, 0, 'position', false)
		bone.createKeyframe({x: 8}, 1, 'position', false)
		const cube = new Cube({from: [0,0,0], to: [4,4,4]}).addTo(group).init()
		const tex = new Texture({name: 'color.png'}).add(false)
		tex.ctx.fillRect(0,0,tex.canvas.width,tex.canvas.height)
		tex.updateMaterial()
		tex.saved = true
		for (const face of Object.values(cube.faces)) face.texture = tex.uuid
		cube.preview_controller.updateFaces(cube)
		const menu = MenuBar.menus.file.structure
		window.toggle = menu[menu.indexOf('save_project_as') + 1]
		check(toggle.icon() === 'check_box_outline_blank', 'default off')
		toggle.click()
		check(!Project.saved && toggle.icon() === 'check_box', 'enabled')
		const first = Project
		createProject()
		check(toggle.icon() === 'check_box_outline_blank', 'independent tab')
		first.select()
		check(toggle.icon() === 'check_box', 'restored tab')
		Project.save_path = ${JSON.stringify(base + '.bbmodel')}
		Project.export_options.gltf = {encoding:'binary', embed_textures:false, animations:false}
		window.errors = []
		const toast = Blockbench.showToastNotification
		Blockbench.showToastNotification = options => { errors.push(options.text); return toast.call(Blockbench, options) }
	})()`)
	await run('Timeline.time = 0.25; BarItems.save_project.onClick()')
	assert.equal(await run('Timeline.time'), 0.25)
	assert.equal(await run('Codecs.gltf.getExportOptions().encoding'), 'binary')
	assert.equal(read('.bbmodel').export_gltf_on_save, true)
	await until(() => fs.existsSync(base + '.gltf'))
	const model = read('.gltf')
	assert.ok(model.images[0].uri.startsWith('data:image/'))
	assert.ok(model.buffers[0].uri.startsWith('data:'))
	assert.equal(model.animations[0].name, 'walk')
	await run(`(async () => {
		const compile = Codecs.gltf.compile.bind(Codecs.gltf)
		Codecs.gltf.compile = async options => {
			Codecs.gltf.compile = compile
			const result = compile(options)
			await new Promise(resolve => window.release = resolve)
			return result
		}
		await BarItems.save_project.onClick()
		Animation.all[0].name = 'latest'
		await BarItems.export_over.onClick()
		release()
	})()`)
	await until(() => read('.gltf').animations[0].name === 'latest')
	await run(`(() => {
		const original = Blockbench.export
		Blockbench.export = options => options.custom_writer(null, ${JSON.stringify(base + '-new.bbmodel')})
		try { BarItems.save_project_as.click() } finally { Blockbench.export = original }
	})()`)
	await until(() => fs.existsSync(base + '-new.gltf'))
	assert.equal(read('-new.gltf').animations[0].name, 'latest')
	await run(`(async () => {
		const original = THREE.GLTFExporter.prototype.parse
		THREE.GLTFExporter.prototype.parse = () => { throw Error('test export failure') }
		Timeline.time = 0.375
		Animation.all[0].name = 'failed'
		try { await BarItems.save_project.onClick() } finally { THREE.GLTFExporter.prototype.parse = original }
	})()`)
	await until(() => run("errors.some(text => text.includes('new.gltf'))"))
	assert.equal(await run('Timeline.time'), 0.375)
	assert.equal(read('-new.bbmodel').animations[0].name, 'failed')
	assert.equal(read('-new.gltf').animations[0].name, 'latest')
	fs.mkdirSync(base + '-bad.gltf')
	await run(`Project.save_path = ${JSON.stringify(base + '-bad.bbmodel')}; BarItems.save_project.onClick()`)
	await until(() => run("errors.some(text => text.includes('bad.gltf'))"))
	assert.ok(read('-bad.bbmodel').meta && await run('Project.saved'))
	await run(`Codecs.project.load(${JSON.stringify(read('.bbmodel'))}, {path: 'test.bbmodel', no_file:true}); void 0`)
	assert.equal(await run('toggle.icon()'), 'check_box')
	await run(`Codecs.gltf.compile = () => { window.unexpectedExport = true }; toggle.click(); Project.save_path = ${JSON.stringify(base + '-off.bbmodel')}; BarItems.save_project.onClick()`)
	assert.equal(read('-off.bbmodel').export_gltf_on_save, false)
	assert.ok(!fs.existsSync(base + '-off.gltf'))
	assert.ok(!await run('window.unexpectedExport'))
	const legacy = read('.bbmodel')
	delete legacy.export_gltf_on_save
	await run(`Codecs.project.load(${JSON.stringify(legacy)}, {path: 'old.bbmodel', no_file:true}); void 0`)
	assert.equal(await run('toggle.icon()'), 'check_box_outline_blank')
}
