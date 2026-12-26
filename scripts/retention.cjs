const fs = require('node:fs')
const {join} = require('node:path')
const {tmpdir} = require('node:os')

function prune(root = tmpdir(), apply = false) {
	const logs = [], targets = []
	for (const entry of fs.readdirSync(root, {withFileTypes: true})) {
		if (!entry.isDirectory() || !/^iolobench-(check|smoke)-[a-zA-Z0-9]{6}$/.test(entry.name)) continue
		const dir = join(root, entry.name)
		const stat = name => fs.lstatSync(join(dir, name), {throwIfNoEntry: false})
		if (stat('.pin')) continue
		if (entry.name.startsWith('iolobench-check-')) {
			const log = stat('output.log')
			if (log?.isFile() && fs.readdirSync(dir).length === 1) logs.push({dir, time: log.mtimeMs})
		} else if (stat('.smoke-owner')?.isFile() && Date.now() - fs.statSync(dir).mtimeMs > 86400000) {
			const pid = Number(fs.readFileSync(join(dir, '.smoke-owner'), 'utf8'))
			if (!Number.isSafeInteger(pid) || pid <= 0 || pid > 2147483647) continue
			try { process.kill(pid, 0) } catch (error) {
				if (error.code === 'ESRCH' && !stat('SingletonLock')) targets.push(dir)
			}
		}
	}
	for (const {dir} of logs.sort((a, b) => b.time - a.time || a.dir.localeCompare(b.dir)).slice(2)) targets.push(dir)
	if (apply) for (const dir of targets) {
		if (fs.existsSync(join(dir, '.pin'))) continue
		fs.rmSync(dir, {recursive: true, force: true})
	}
	return targets
}

exports.cleanup = () => {
	try { prune(tmpdir(), true) } catch (error) { console.warn('Skipping scratch cleanup', error.message) }
}
exports.prune = prune
if (require.main === module) {
	const apply = process.argv.includes('--apply')
	for (const dir of prune(tmpdir(), apply)) console.log(apply ? 'Removed' : 'Would remove', dir)
}
