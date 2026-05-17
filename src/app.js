const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
const MESES_CURTO = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

let mesAtual = new Date().getMonth() + 1
let anoAtual = new Date().getFullYear()
let categorias = []
let modalTipo = 'gasto'
let invFiltro = 'todos'
let todosInvestimentos = []
let modoPrivado = false

// IDs de edição
let editandoGastoId  = null
let editandoGanhoId  = null
let editandoInvId    = null
let editandoMetaId   = null

// ─── Privacidade ──────────────────────────────────────────────────────────────
function togglePrivacidade() {
  modoPrivado = !modoPrivado
  document.getElementById('btn-privacidade').textContent = modoPrivado ? '👁️' : '🙈'
  aplicarPrivacidade()
}
function aplicarPrivacidade() {
  document.querySelectorAll('.privado').forEach(el => {
    el.style.filter = modoPrivado ? 'blur(8px)' : 'none'
  })
}

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  categorias = await window.gastou.categorias.listar()
  preencherSelectCat()
  document.getElementById('f-data').value = hoje()
  document.getElementById('f-inv-data').value = hoje()
  atualizarLabel()
  await renderizar()
}

function hoje() { return new Date().toISOString().split('T')[0] }
function fmt(v) { return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }
function fmtPct(v) { return (v >= 0 ? '+' : '') + v.toFixed(2) + '%' }
function atualizarLabel() { document.getElementById('mes-label').textContent = `${MESES[mesAtual - 1]} ${anoAtual}` }
function preencherSelectCat() {
  document.getElementById('f-cat').innerHTML = categorias.map(c => `<option value="${c.id}">${c.nome}</option>`).join('')
}

// ─── Nav ──────────────────────────────────────────────────────────────────────
function showView(nome) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'))
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'))
  document.getElementById(`view-${nome}`).classList.add('active')
  document.getElementById(`nav-${nome}`).classList.add('active')

  // Mostra os botões certos no topbar
  ['dashboard','movimentacoes','investimentos','metas'].forEach(v => {
    const el = document.getElementById(`actions-${v}`)
    if (el) el.style.display = v === nome ? 'block' : 'none'
  })
}

async function mudarMes(delta) {
  mesAtual += delta
  if (mesAtual > 12) { mesAtual = 1; anoAtual++ }
  if (mesAtual < 1)  { mesAtual = 12; anoAtual-- }
  atualizarLabel()
  await renderizar()
}

// ─── Render principal ─────────────────────────────────────────────────────────
async function renderizar() {
  const filtro = { mes: mesAtual, ano: anoAtual }
  const [gastos, ganhos, resumo, totalGasto, totalGanho] = await Promise.all([
    window.gastou.gastos.listar(filtro),
    window.gastou.ganhos.listar(filtro),
    window.gastou.gastos.resumo(filtro),
    window.gastou.gastos.total(filtro),
    window.gastou.ganhos.total(filtro),
  ])
  const saldo = totalGanho - totalGasto

  document.getElementById('sidebar-ganhos').textContent = fmt(totalGanho)
  document.getElementById('sidebar-gastos').textContent = fmt(totalGasto)
  const saldoEl = document.getElementById('sidebar-saldo')
  saldoEl.textContent = fmt(saldo)
  saldoEl.className = 'saldo-val privado ' + (saldo >= 0 ? 'pos' : 'neg')

  document.getElementById('card-ganhos').textContent = fmt(totalGanho)
  document.getElementById('card-gastos').textContent = fmt(totalGasto)
  const cardSaldo = document.getElementById('card-saldo')
  cardSaldo.textContent = fmt(saldo)
  cardSaldo.className = 'card-value privado ' + (saldo >= 0 ? 'green' : 'red')

  await renderGrafico()
  renderCategorias(resumo, totalGasto)
  renderMovimentacoes(gastos, ganhos)
  await renderInvestimentos()
  await renderMetas()
  aplicarPrivacidade()
}

// ─── Gráfico ──────────────────────────────────────────────────────────────────
async function renderGrafico() {
  const el = document.getElementById('chart-bars')
  const meses = []
  for (let i = 5; i >= 0; i--) {
    let m = mesAtual - i, a = anoAtual
    if (m <= 0) { m += 12; a-- }
    meses.push({ mes: m, ano: a })
  }
  const dados = await Promise.all(meses.map(async ({ mes, ano }) => ({
    label: MESES_CURTO[mes - 1],
    ganho: await window.gastou.ganhos.total({ mes, ano }),
    gasto: await window.gastou.gastos.total({ mes, ano }),
  })))
  const maxVal = Math.max(...dados.flatMap(d => [d.ganho, d.gasto]), 1)
  el.innerHTML = dados.map(d => {
    const hG = Math.round((d.ganho / maxVal) * 100)
    const hE = Math.round((d.gasto / maxVal) * 100)
    return `<div class="chart-bar-wrap">
      <div class="chart-bar-group">
        <div class="bar ganho" style="height:${hG}px" title="Ganhos: ${fmt(d.ganho)}"></div>
        <div class="bar gasto" style="height:${hE}px" title="Gastos: ${fmt(d.gasto)}"></div>
      </div>
      <div class="chart-label">${d.label}</div>
    </div>`
  }).join('')
}

// ─── Categorias ───────────────────────────────────────────────────────────────
function renderCategorias(resumo, totalGasto) {
  const el = document.getElementById('cat-list')
  if (!resumo.length) { el.innerHTML = `<div class="empty"><div class="emoji">📊</div><p>Nenhum gasto ainda.</p></div>`; return }
  el.innerHTML = resumo.map(c => {
    const pct = totalGasto > 0 ? (c.total / totalGasto * 100).toFixed(1) : 0
    return `<div class="cat-item">
      <div class="cat-header">
        <span class="cat-name" style="color:${c.cor}">${c.nome}</span>
        <span class="cat-val privado">${fmt(c.total)} · ${pct}%</span>
      </div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${c.cor}"></div></div>
    </div>`
  }).join('')
}

// ─── Movimentações ────────────────────────────────────────────────────────────
function renderMovimentacoes(gastos, ganhos) {
  const el = document.getElementById('mov-list')
  const tudo = [
    ...gastos.map(g => ({ ...g, tipo: 'gasto' })),
    ...ganhos.map(g => ({ ...g, tipo: 'ganho' })),
  ].sort((a, b) => b.data.localeCompare(a.data))

  if (!tudo.length) { el.innerHTML = `<div class="empty"><div class="emoji">↕</div><p>Nenhuma movimentação.</p></div>`; return }

  el.innerHTML = tudo.map(item => {
    const data = new Date(item.data + 'T12:00:00').toLocaleDateString('pt-BR')
    const isGanho = item.tipo === 'ganho'
    const cor = isGanho ? 'var(--green)' : (item.cor || 'var(--danger)')
    const meta = isGanho ? `Ganho · ${data}` : `${item.categoria} · ${data}`
    const editFn = isGanho ? `editarGanho(${item.id})` : `editarGasto(${item.id})`
    const delFn  = isGanho ? `deletarGanho(${item.id})` : `deletarGasto(${item.id})`
    return `<div class="item">
      <div class="item-dot" style="background:${cor}"></div>
      <div class="item-info">
        <div class="item-desc">${item.descricao}</div>
        <div class="item-meta">${meta}</div>
      </div>
      <div class="item-valor privado ${isGanho ? 'pos' : 'neg'}">${isGanho ? '+' : '-'}${fmt(item.valor)}</div>
      <div class="item-btns">
        <button class="btn-edit" onclick="${editFn}" title="Editar">✏️</button>
        <button class="btn-del"  onclick="${delFn}"  title="Remover">✕</button>
      </div>
    </div>`
  }).join('')
}

// ─── Editar movimentação ──────────────────────────────────────────────────────
async function editarGasto(id) {
  const lista = await window.gastou.gastos.listar({ mes: mesAtual, ano: anoAtual })
  const item = lista.find(g => g.id === id)
  if (!item) return
  editandoGastoId = id
  editandoGanhoId = null
  modalTipo = 'gasto'
  document.getElementById('f-desc').value  = item.descricao
  document.getElementById('f-valor').value = item.valor
  document.getElementById('f-data').value  = item.data
  document.getElementById('f-cat').value   = item.categoria_id
  abrirModalDireto('Editar gasto', 'vermelho', 'form-padrao', true)
}

async function editarGanho(id) {
  const lista = await window.gastou.ganhos.listar({ mes: mesAtual, ano: anoAtual })
  const item = lista.find(g => g.id === id)
  if (!item) return
  editandoGanhoId = id
  editandoGastoId = null
  modalTipo = 'ganho'
  document.getElementById('f-desc').value  = item.descricao
  document.getElementById('f-valor').value = item.valor
  document.getElementById('f-data').value  = item.data
  document.getElementById('f-cat-wrap').style.display = 'none'
  abrirModalDireto('Editar ganho', 'verde', 'form-padrao', true)
}

// ─── Investimentos ────────────────────────────────────────────────────────────
async function renderInvestimentos() {
  todosInvestimentos = await window.gastou.inv.listar()
  let totalInvestido = 0, totalAtual = 0
  for (const inv of todosInvestimentos) { totalInvestido += calcInvestido(inv); totalAtual += calcAtual(inv) }
  const valorizacao   = totalAtual - totalInvestido
  const rentabilidade = totalInvestido > 0 ? (valorizacao / totalInvestido * 100) : 0

  document.getElementById('inv-total-investido').textContent = fmt(totalInvestido)
  document.getElementById('inv-total-atual').textContent     = fmt(totalAtual)
  document.getElementById('sidebar-carteira').textContent    = fmt(totalAtual)

  const valEl  = document.getElementById('inv-valorizacao')
  valEl.textContent = fmt(valorizacao)
  valEl.className   = 'card-value privado ' + (valorizacao >= 0 ? 'green' : 'red')

  const rentEl  = document.getElementById('inv-rentabilidade')
  rentEl.textContent = fmtPct(rentabilidade)
  rentEl.className   = 'card-value privado ' + (rentabilidade >= 0 ? 'green' : 'red')

  renderListaInv()
}

function calcInvestido(inv) {
  if (inv.tipo === 'rf') return Number(inv.aplicado) || 0
  return (Number(inv.qtd) || 0) * (Number(inv.precoMedio) || 0)
}
function calcAtual(inv) {
  if (inv.tipo === 'rf') return Number(inv.atualRf) || Number(inv.aplicado) || 0
  return (Number(inv.qtd) || 0) * (Number(inv.precoAtual) || Number(inv.precoMedio) || 0)
}

function filtrarInv(tipo) {
  invFiltro = tipo
  document.querySelectorAll('.inv-tab').forEach(t => t.classList.remove('active'))
  document.getElementById(`itab-${tipo}`).classList.add('active')
  renderListaInv()
}

function renderListaInv() {
  const el = document.getElementById('inv-list')
  const lista = invFiltro === 'todos' ? todosInvestimentos : todosInvestimentos.filter(i => i.tipo === invFiltro)
  if (!lista.length) { el.innerHTML = `<div class="empty"><div class="emoji">📈</div><p>Nenhum investimento aqui ainda.</p></div>`; return }
  el.innerHTML = lista.map(inv => {
    const investido = calcInvestido(inv), atual = calcAtual(inv)
    const val = atual - investido
    const pct = investido > 0 ? (val / investido * 100) : 0
    const badgeClass = { acao:'badge-acao', fii:'badge-fii', rf:'badge-rf' }[inv.tipo]
    const badgeLabel = { acao:'AÇÃO', fii:'FII', rf:'RENDA FIXA' }[inv.tipo]
    const metaTxt = inv.tipo === 'rf'
      ? `Aplicado: ${fmt(investido)} · Taxa: ${inv.taxa}%`
      : `${inv.qtd} cotas · PM: ${fmt(inv.precoMedio)} · Atual: ${fmt(inv.precoAtual)}`
    return `<div class="item">
      <div class="item-info">
        <div class="item-desc"><span class="item-badge ${badgeClass}">${badgeLabel}</span>${inv.ticker}</div>
        <div class="item-meta privado">${metaTxt}</div>
      </div>
      <div style="text-align:right;margin-right:8px">
        <div class="item-valor blue privado">${fmt(atual)}</div>
        <div style="font-size:12px" class="privado ${val >= 0 ? 'val-positivo' : 'val-negativo'}">${val >= 0 ? '+' : ''}${fmt(val)} (${fmtPct(pct)})</div>
      </div>
      <div class="item-btns">
        <button class="btn-edit" onclick="editarInv(${inv.id})" title="Editar">✏️</button>
        <button class="btn-del"  onclick="deletarInv(${inv.id})" title="Remover">✕</button>
      </div>
    </div>`
  }).join('')
}

async function editarInv(id) {
  const inv = todosInvestimentos.find(i => i.id === id)
  if (!inv) return
  editandoInvId = id
  modalTipo = 'inv'
  document.getElementById('f-inv-tipo').value = inv.tipo
  document.getElementById('f-inv-ticker').value = inv.ticker
  document.getElementById('f-inv-data').value   = inv.data
  atualizarFormInv()
  if (inv.tipo === 'rf') {
    document.getElementById('f-inv-aplicado').value  = inv.aplicado
    document.getElementById('f-inv-taxa').value      = inv.taxa
    document.getElementById('f-inv-atual-rf').value  = inv.atualRf
  } else {
    document.getElementById('f-inv-qtd').value         = inv.qtd
    document.getElementById('f-inv-preco-medio').value = inv.precoMedio
    document.getElementById('f-inv-preco-atual').value = inv.precoAtual
  }
  abrirModalDireto('Editar investimento', 'azul', 'form-inv', false)
}

// ─── Metas ────────────────────────────────────────────────────────────────────
async function renderMetas() {
  const metas = await window.gastou.metas.listar()
  const el = document.getElementById('metas-list')
  if (!metas.length) {
    el.innerHTML = `<div class="empty"><div class="emoji">🎯</div><p>Nenhuma meta ainda.<br>Clique em "+ Meta" para começar!</p></div>`
    return
  }
  el.innerHTML = metas.map(meta => {
    const alvo    = Number(meta.alvo) || 0
    const atual   = Number(meta.atual) || 0
    const pct     = alvo > 0 ? Math.min((atual / alvo) * 100, 100) : 0
    const completa = pct >= 100
    const emoji   = meta.emoji || '🎯'
    return `<div class="meta-item">
      <div class="meta-header">
        <div class="meta-nome">${emoji} ${meta.nome}</div>
        <div class="item-btns" style="opacity:1">
          <button class="btn-edit" onclick="editarMeta(${meta.id})" title="Editar">✏️</button>
          <button class="btn-del"  onclick="deletarMeta(${meta.id})" title="Remover">✕</button>
        </div>
      </div>
      <div class="meta-valores">
        <span>Atual: <b class="privado">${fmt(atual)}</b></span>
        <span>Meta: <b class="privado">${fmt(alvo)}</b></span>
        <span>Faltam: <b class="privado">${fmt(Math.max(alvo - atual, 0))}</b></span>
      </div>
      <div class="meta-bar-track">
        <div class="meta-bar-fill ${completa ? 'completa' : ''}" style="width:${pct}%"></div>
      </div>
      <div class="meta-footer">
        <div class="meta-pct ${completa ? 'completa' : ''}">${completa ? '✅ Concluída!' : pct.toFixed(1) + '% concluído'}</div>
      </div>
    </div>`
  }).join('')
}

async function editarMeta(id) {
  const metas = await window.gastou.metas.listar()
  const meta  = metas.find(m => m.id === id)
  if (!meta) return
  editandoMetaId = id
  modalTipo = 'meta'
  document.getElementById('f-meta-nome').value  = meta.nome
  document.getElementById('f-meta-alvo').value  = meta.alvo
  document.getElementById('f-meta-atual').value = meta.atual
  document.getElementById('f-meta-emoji').value = meta.emoji || ''
  abrirModalDireto('Editar meta', 'roxo', 'form-meta', false)
}

// ─── Deletar ──────────────────────────────────────────────────────────────────
async function deletarGasto(id) { await window.gastou.gastos.deletar(id); await renderizar() }
async function deletarGanho(id) { await window.gastou.ganhos.deletar(id); await renderizar() }
async function deletarInv(id)   { await window.gastou.inv.deletar(id); await renderInvestimentos(); aplicarPrivacidade() }
async function deletarMeta(id)  { await window.gastou.metas.deletar(id); await renderMetas(); aplicarPrivacidade() }

// ─── Modal helpers ────────────────────────────────────────────────────────────
function abrirModalDireto(title, cls, formVisivel, showCatWrap) {
  ['form-padrao','form-inv','form-meta'].forEach(f => {
    document.getElementById(f).style.display = f === formVisivel ? 'block' : 'none'
  })
  if (formVisivel === 'form-padrao') {
    document.getElementById('f-cat-wrap').style.display = showCatWrap ? 'block' : 'none'
  }
  document.getElementById('modal-title').textContent = title
  document.getElementById('modal-title').className   = cls
  document.getElementById('btn-save').className      = `btn-save ${cls}`
  document.getElementById('overlay').classList.add('open')
}

function abrirModal(tipo) {
  modalTipo      = tipo
  editandoGastoId = null
  editandoGanhoId = null
  editandoInvId   = null
  editandoMetaId  = null

  const titles = {
    ganho: ['Novo ganho',        'verde',    'form-padrao', false],
    gasto: ['Novo gasto',        'vermelho', 'form-padrao', true],
    inv:   ['Novo investimento', 'azul',     'form-inv',    false],
    meta:  ['Nova meta',         'roxo',     'form-meta',   false],
  }
  const [title, cls, form, showCat] = titles[tipo]
  abrirModalDireto(title, cls, form, showCat)
  if (tipo === 'ganho' || tipo === 'gasto') document.getElementById('f-desc').focus()
  if (tipo === 'meta') document.getElementById('f-meta-nome').focus()
}

function atualizarFormInv() {
  const tipo = document.getElementById('f-inv-tipo').value
  document.getElementById('f-inv-mercado').style.display = tipo !== 'rf' ? 'block' : 'none'
  document.getElementById('f-inv-rf').style.display      = tipo === 'rf' ? 'block' : 'none'
}

function fecharModal() {
  document.getElementById('overlay').classList.remove('open')
  // Limpa tudo
  ;['f-desc','f-valor','f-inv-ticker','f-inv-qtd','f-inv-preco-medio',
    'f-inv-preco-atual','f-inv-aplicado','f-inv-taxa','f-inv-atual-rf',
    'f-meta-nome','f-meta-alvo','f-meta-atual','f-meta-emoji'
  ].forEach(id => { document.getElementById(id).value = '' })
  document.getElementById('f-data').value     = hoje()
  document.getElementById('f-inv-data').value = hoje()
  editandoGastoId = null
  editandoGanhoId = null
  editandoInvId   = null
  editandoMetaId  = null
}

function fecharModalOverlay(e) { if (e.target === document.getElementById('overlay')) fecharModal() }

// ─── Salvar ───────────────────────────────────────────────────────────────────
async function salvar() {
  if (modalTipo === 'inv')  { await salvarInv();  return }
  if (modalTipo === 'meta') { await salvarMeta(); return }

  const descricao = document.getElementById('f-desc').value.trim()
  const valor     = parseFloat(document.getElementById('f-valor').value)
  const data      = document.getElementById('f-data').value
  if (!descricao || isNaN(valor) || valor <= 0 || !data) { alert('Preencha todos os campos.'); return }

  if (modalTipo === 'ganho') {
    if (editandoGanhoId) {
      await window.gastou.ganhos.atualizar({ id: editandoGanhoId, descricao, valor, data })
    } else {
      await window.gastou.ganhos.adicionar({ descricao, valor, data })
    }
  } else {
    const categoria_id = parseInt(document.getElementById('f-cat').value)
    if (editandoGastoId) {
      await window.gastou.gastos.atualizar({ id: editandoGastoId, descricao, valor, categoria_id, data })
    } else {
      await window.gastou.gastos.adicionar({ descricao, valor, categoria_id, data })
    }
  }
  const [ano, mes] = data.split('-').map(Number)
  mesAtual = mes; anoAtual = ano; atualizarLabel()
  fecharModal()
  await renderizar()
}

async function salvarInv() {
  const tipo   = document.getElementById('f-inv-tipo').value
  const ticker = document.getElementById('f-inv-ticker').value.trim().toUpperCase()
  const data   = document.getElementById('f-inv-data').value
  if (!ticker || !data) { alert('Preencha ticker e data.'); return }
  let dados = { tipo, ticker, data }
  if (tipo === 'rf') {
    const aplicado = parseFloat(document.getElementById('f-inv-aplicado').value)
    const taxa     = parseFloat(document.getElementById('f-inv-taxa').value)
    const atualRf  = parseFloat(document.getElementById('f-inv-atual-rf').value)
    if (isNaN(aplicado) || isNaN(taxa)) { alert('Preencha valor aplicado e taxa.'); return }
    dados = { ...dados, aplicado, taxa, atualRf: isNaN(atualRf) ? aplicado : atualRf }
  } else {
    const qtd        = parseFloat(document.getElementById('f-inv-qtd').value)
    const precoMedio = parseFloat(document.getElementById('f-inv-preco-medio').value)
    const precoAtual = parseFloat(document.getElementById('f-inv-preco-atual').value)
    if (isNaN(qtd) || isNaN(precoMedio)) { alert('Preencha quantidade e preço médio.'); return }
    dados = { ...dados, qtd, precoMedio, precoAtual: isNaN(precoAtual) ? precoMedio : precoAtual }
  }
  if (editandoInvId) {
    await window.gastou.inv.atualizar({ id: editandoInvId, ...dados })
  } else {
    await window.gastou.inv.adicionar(dados)
  }
  fecharModal()
  await renderInvestimentos()
  aplicarPrivacidade()
  showView('investimentos')
}

async function salvarMeta() {
  const nome  = document.getElementById('f-meta-nome').value.trim()
  const alvo  = parseFloat(document.getElementById('f-meta-alvo').value)
  const atual = parseFloat(document.getElementById('f-meta-atual').value)
  const emoji = document.getElementById('f-meta-emoji').value.trim()
  if (!nome || isNaN(alvo) || alvo <= 0) { alert('Preencha nome e valor alvo.'); return }
  const dados = { nome, alvo, atual: isNaN(atual) ? 0 : atual, emoji }
  if (editandoMetaId) {
    await window.gastou.metas.atualizar({ id: editandoMetaId, ...dados })
  } else {
    await window.gastou.metas.adicionar(dados)
  }
  fecharModal()
  await renderMetas()
  aplicarPrivacidade()
  showView('metas')
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal() })
init()