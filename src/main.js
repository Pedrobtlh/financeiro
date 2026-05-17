const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const fs = require('fs')

let db

async function initDB() {
  const dbPath = path.join(app.getPath('userData'), 'gastou.json')
  if (fs.existsSync(dbPath)) {
    const raw = fs.readFileSync(dbPath, 'utf8')
    db = JSON.parse(raw)
    if (!db.ganhos) db.ganhos = []
    if (!db.nextGanhoId) db.nextGanhoId = 1
    if (!db.investimentos) db.investimentos = []
    if (!db.nextInvId) db.nextInvId = 1
    if (!db.metas) db.metas = []
    if (!db.nextMetaId) db.nextMetaId = 1
  } else {
    db = {
      categorias: [
        { id: 1, nome: 'Alimentação', cor: '#ef4444' },
        { id: 2, nome: 'Transporte',  cor: '#f97316' },
        { id: 3, nome: 'Moradia',     cor: '#8b5cf6' },
        { id: 4, nome: 'Saúde',       cor: '#10b981' },
        { id: 5, nome: 'Lazer',       cor: '#3b82f6' },
        { id: 6, nome: 'Outros',      cor: '#6b7280' },
      ],
      gastos: [], ganhos: [], investimentos: [], metas: [],
      nextId: 1, nextGanhoId: 1, nextInvId: 1, nextMetaId: 1
    }
    salvarDB()
  }
}

function salvarDB() {
  const dbPath = path.join(app.getPath('userData'), 'gastou.json')
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8')
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1100, height: 720, minWidth: 900, minHeight: 600,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    titleBarStyle: 'hiddenInset', backgroundColor: '#0f0f0f', show: false
  })
  win.loadFile(path.join(__dirname, 'index.html'))
  win.once('ready-to-show', () => win.show())
}

app.whenReady().then(async () => { await initDB(); createWindow() })
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })

function filtrarPorMes(lista, mes, ano) {
  const mesStr = String(mes).padStart(2, '0'), anoStr = String(ano)
  return lista.filter(g => { const [y, m] = g.data.split('-'); return m === mesStr && y === anoStr })
}

// ─── Gastos ───────────────────────────────────────────────────────────────────
ipcMain.handle('gastos:listar', (_, { mes, ano } = {}) => {
  let gastos = mes && ano ? filtrarPorMes(db.gastos, mes, ano) : db.gastos.slice(-100)
  return gastos.sort((a, b) => b.data.localeCompare(a.data)).map(g => {
    const cat = db.categorias.find(c => c.id === g.categoria_id)
    return { ...g, categoria: cat?.nome, cor: cat?.cor }
  })
})
ipcMain.handle('gastos:adicionar', (_, { descricao, valor, categoria_id, data }) => {
  const id = db.nextId++; db.gastos.push({ id, descricao, valor, categoria_id, data }); salvarDB(); return { id }
})
ipcMain.handle('gastos:deletar', (_, id) => { db.gastos = db.gastos.filter(g => g.id !== id); salvarDB(); return { ok: true } })
ipcMain.handle('gastos:resumo', (_, { mes, ano }) => {
  const totais = {}
  for (const g of filtrarPorMes(db.gastos, mes, ano)) totais[g.categoria_id] = (totais[g.categoria_id] || 0) + g.valor
  return Object.entries(totais).map(([id, total]) => {
    const cat = db.categorias.find(c => c.id === Number(id))
    return { nome: cat?.nome, cor: cat?.cor, total }
  }).sort((a, b) => b.total - a.total)
})
ipcMain.handle('gastos:total', (_, { mes, ano }) => filtrarPorMes(db.gastos, mes, ano).reduce((acc, g) => acc + g.valor, 0))
ipcMain.handle('categorias:listar', () => db.categorias)

// ─── Ganhos ───────────────────────────────────────────────────────────────────
ipcMain.handle('ganhos:listar', (_, { mes, ano } = {}) => {
  let ganhos = mes && ano ? filtrarPorMes(db.ganhos, mes, ano) : db.ganhos.slice(-100)
  return ganhos.sort((a, b) => b.data.localeCompare(a.data))
})
ipcMain.handle('ganhos:adicionar', (_, { descricao, valor, data }) => {
  const id = db.nextGanhoId++; db.ganhos.push({ id, descricao, valor, data }); salvarDB(); return { id }
})
ipcMain.handle('ganhos:deletar', (_, id) => { db.ganhos = db.ganhos.filter(g => g.id !== id); salvarDB(); return { ok: true } })
ipcMain.handle('ganhos:total', (_, { mes, ano }) => filtrarPorMes(db.ganhos, mes, ano).reduce((acc, g) => acc + g.valor, 0))

// ─── Investimentos ────────────────────────────────────────────────────────────
ipcMain.handle('inv:listar', () => db.investimentos)
ipcMain.handle('inv:adicionar', (_, dados) => {
  const id = db.nextInvId++; db.investimentos.push({ id, ...dados }); salvarDB(); return { id }
})
ipcMain.handle('inv:deletar', (_, id) => { db.investimentos = db.investimentos.filter(i => i.id !== id); salvarDB(); return { ok: true } })

// ─── Metas ────────────────────────────────────────────────────────────────────
ipcMain.handle('metas:listar', () => db.metas)
ipcMain.handle('metas:adicionar', (_, dados) => {
  const id = db.nextMetaId++; db.metas.push({ id, ...dados }); salvarDB(); return { id }
})
ipcMain.handle('metas:atualizar', (_, { id, ...dados }) => {
  const idx = db.metas.findIndex(m => m.id === id)
  if (idx !== -1) { db.metas[idx] = { id, ...dados }; salvarDB() }
  return { ok: true }
})
ipcMain.handle('metas:deletar', (_, id) => { db.metas = db.metas.filter(m => m.id !== id); salvarDB(); return { ok: true } })