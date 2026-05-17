const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('gastou', {
  gastos: {
    listar:    (f) => ipcRenderer.invoke('gastos:listar', f),
    adicionar: (d) => ipcRenderer.invoke('gastos:adicionar', d),
    deletar:   (id) => ipcRenderer.invoke('gastos:deletar', id),
    resumo:    (f) => ipcRenderer.invoke('gastos:resumo', f),
    total:     (f) => ipcRenderer.invoke('gastos:total', f),
  },
  ganhos: {
    listar:    (f) => ipcRenderer.invoke('ganhos:listar', f),
    adicionar: (d) => ipcRenderer.invoke('ganhos:adicionar', d),
    deletar:   (id) => ipcRenderer.invoke('ganhos:deletar', id),
    total:     (f) => ipcRenderer.invoke('ganhos:total', f),
  },
  categorias: { listar: () => ipcRenderer.invoke('categorias:listar') },
  inv: {
    listar:    () => ipcRenderer.invoke('inv:listar'),
    adicionar: (d) => ipcRenderer.invoke('inv:adicionar', d),
    deletar:   (id) => ipcRenderer.invoke('inv:deletar', id),
  },
  metas: {
    listar:    () => ipcRenderer.invoke('metas:listar'),
    adicionar: (d) => ipcRenderer.invoke('metas:adicionar', d),
    atualizar: (d) => ipcRenderer.invoke('metas:atualizar', d),
    deletar:   (id) => ipcRenderer.invoke('metas:deletar', id),
  }
})