const { app, BrowserWindow } = require('electron')
const remote = require('@electron/remote/main')
const { join } = require('node:path')
const [name, profile] = process.argv.slice(2)
app.setPath('userData', profile)
remote.initialize()

app
	.whenReady()
	.then(async () => {
		const win = new BrowserWindow({
			show: false,
			width: 1400,
			height: 900,
			webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false },
		})
		const contents = win.webContents
		remote.enable(contents)
		contents.session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, done) =>
			done({ cancel: true })
		)
		contents.session.setPermissionRequestHandler((_, permission, done) => done(false))
		await win.loadFile(join(__dirname, '../../index.html'))
		if (!(await contents.executeJavaScript('window.Blockbench?.setup_successful'))) {
			throw Error('Renderer failed to start. Run npm run build-electron first.')
		}
		const feature = require('./cases.cjs').features.get(name)
		if (!feature) throw Error('Unknown smoke case')
		const test = require('./' + name + '.cjs')
		const helpers = require('./helpers.cjs')
		const result = feature.environment === 'main'
			? await test(win, helpers)
			: await contents.executeJavaScript(`(${test})((${helpers})())`)
		console.log('PASS', name, result ?? '')
		app.exit(0)
	})
	.catch((error) => {
		console.error(error)
		app.exit(1)
	})
