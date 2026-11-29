'use strict';
/* GCA Finance · app de finanças pessoais (fase 1: lançamentos à mão + tudo o que o FATURA fazia) */
const SB_URL = 'https://rpsjirjhieefobowptas.supabase.co';
const SB_KEY = 'sb_publishable_u1km4DDtlUqUq7gdRXiJyA_rBK7n5_8';
const VERSAO = 'v2.2-2026-11-29';
const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gcaf-sessao' } });

/* ================================================================ utilidades */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const BRL = v => (v < -0.004 ? '− ' : '') + 'R$ ' + Math.abs(+v || 0).toLocaleString('pt-BR', { minimumFractionDigits:2, maximumFractionDigits:2 });
const pct = v => (v > 0 ? '+' : '') + v.toLocaleString('pt-BR', { maximumFractionDigits:1 }) + '%';
const kfmt = v => v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits:1 }) + ' mil' : 'R$ ' + Math.round(v);
const soma = a => a.reduce((s, t) => s + (+t.valor || 0), 0);
const r2 = v => Math.round(v * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const MESN = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const DIAS = ['dom','seg','ter','qua','qui','sex','sáb'];
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
const mesNome = k => MESN[+k.slice(5,7) - 1];
const mesLabel = k => cap(mesNome(k)) + ' ' + k.slice(0,4);
const mesCurto = k => mesNome(k).slice(0,3);
const mkAdd = (k, n) => { const d = new Date(+k.slice(0,4), +k.slice(5,7) - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const mDiff = (a, b) => (+b.slice(0,4) - +a.slice(0,4)) * 12 + (+b.slice(5,7) - +a.slice(5,7));
const dLabel = iso => +iso.slice(8,10) + ' ' + MESN[+iso.slice(5,7) - 1].slice(0,3);
const dBR = iso => iso.slice(8,10) + '/' + iso.slice(5,7);
const diaSem = iso => DIAS[new Date(iso + 'T12:00:00').getDay()];
const isoDe = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hoje = () => isoDe(new Date());
const mesHoje = () => hoje().slice(0,7);
const ic = (n, cls) => `<svg class="i ${cls || ''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const lerValor = s => { s = String(s == null ? '' : s).trim().replace(/[^\d,.-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const v = parseFloat(s); return isFinite(v) ? v : 0; };
const fmtValorIn = v => v ? String(v).replace('.', ',') : '';
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const diaNoMes = (k, dia) => { const ult = new Date(+k.slice(0,4), +k.slice(5,7), 0).getDate(); return k + '-' + pad(Math.min(ult, +dia || 1)); };

/* dias úteis (feriados nacionais; sábado conta na regra da CLT) */
const FER_FIXOS = ['01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-25'];
const FER_MOVEIS = ['2026-04-03','2027-03-26','2028-04-14','2029-03-30','2030-04-19'];
const ehFeriado = iso => FER_FIXOS.includes(iso.slice(5)) || FER_MOVEIS.includes(iso);
function nDiaUtil(k, n, sabado) {
  const d = new Date(+k.slice(0,4), +k.slice(5,7) - 1, 1, 12); let c = 0;
  for (let g = 0; g < 40; g++) { const iso = isoDe(d), w = d.getDay();
    if (w !== 0 && (sabado || w !== 6) && !ehFeriado(iso)) { c++; if (c === n) return iso; }
    d.setDate(d.getDate() + 1); }
  return k + '-28';
}
function ultimoDiaUtil(k) { const d = new Date(+k.slice(0,4), +k.slice(5,7), 0, 12);
  while (d.getDay() === 0 || d.getDay() === 6 || ehFeriado(isoDe(d))) d.setDate(d.getDate() - 1); return isoDe(d); }

const BANCOS = [
  ['Nubank','Nu','#820AD1'],['Santander','S','#EC0000'],['Itaú','itaú','#EC7000'],['Bradesco','B','#CC092F'],['Banco do Brasil','BB','#FCF800'],
  ['Caixa','CX','#005CA9'],['Inter','inter','#FF7A00'],['C6 Bank','C6','#1F1F1F'],['PicPay','Pp','#11C76F'],['Mercado Pago','MP','#00B1EA'],
  ['Neon','neon','#00D7F2'],['BTG','BTG','#0D2A5A'],['XP','XP','#111111'],['Sicredi','Si','#3FA110'],['Sicoob','Sc','#003641'],
  ['PagBank','PB','#1BB99A'],['Will Bank','will','#FFD900'],['Banco Pan','pan','#0089D1'],['Original','O','#00A857'],['Next','next','#00FF5F'] ];
function textoSobre(cor) { const h = (cor || '#000').replace('#', ''); if (h.length < 6) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#121420' : '#ffffff'; }
function selo(c, tam) {
  const t = tam || 18, st = `width:${t}px;height:${t}px;border-radius:${Math.round(t * 0.28)}px;flex:none;display:inline-grid;place-items:center;overflow:hidden`;
  if (c && c.logo) return `<span style="${st};background:#fff"><img src="${c.logo}" alt="" style="width:100%;height:100%;object-fit:cover"></span>`;
  if (c && c.sigla && c.cor) return `<span style="${st};background:${c.cor};color:${textoSobre(c.cor)};font-weight:700;font-size:${Math.max(7, Math.round(t * (c.sigla.length > 3 ? 0.3 : c.sigla.length > 2 ? 0.36 : 0.44)))}px;letter-spacing:-.02em;line-height:1">${esc(c.sigla)}</span>`;
  return t > 20 ? `<span class="ic" style="width:${t}px;height:${t}px">${ic(iconeConta(c || {}))}</span>` : ic(iconeConta(c || {}));
}
const ICONES_CAT = ['cart','food','car','home','heart','ticket','repeat','store','plane','bag','users','zap','wallet','coins','target','phone','card'];

/* ================================================================ estado */
let D = null;            // dados do banco
let U = {                // estado de tela
  tela:'inicio', mes:null, aba:'tudo', f:{ q:'', tipo:'todos', contas:[], quem:'todos' },
  rel:{ periodo:'3m', por:'cat', cat:'ALL', quem:'meus', de:null, ate:null },
};
let L = null;            // formulário aberto
let USUARIO = null;

const eu = () => D.pessoas.find(p => p.eu) || D.pessoas[0] || { id:null, nome:'Você' };
const pessoa = id => D.pessoas.find(p => p.id === id) || { id, nome:'Sem pessoa', reembolsa:false };
const categoria = id => D.cats.find(c => c.id === id) || { id, nome:'Sem categoria', icone:'bag' };
const conta = id => D.contas.find(c => c.id === id) || { id, nome:'Sem conta', tipo:'conta' };
const nomePessoa = id => { const p = pessoa(id); return p.eu ? 'Você' : p.nome; };
const iconeConta = c => c.tipo === 'credito' ? 'card' : c.tipo === 'dinheiro' ? 'wallet' : c.tipo === 'pix' ? 'swap' : 'bank';
const ehMeu = t => { const p = pessoa(t.pessoa_id); return !t.pessoa_id || p.eu || p.reembolsa === false; };
const ehGasto = t => t.tipo === 'saida' && !t.emprestimo;
const mesAberto = () => (D && D.cfg && D.cfg.mes_aberto) || mesHoje();
const ativos = l => l.filter(x => x.ativo !== false);

/* ================================================================ banco */
async function lerTudo(tabela, ordem) {
  let out = [], de = 0;
  for (;;) {
    let q = sb.from(tabela).select('*').range(de, de + 999);
    if (ordem) q = q.order(ordem, { ascending:true });
    const { data, error } = await q;
    if (error) throw error;
    out = out.concat(data);
    if (data.length < 1000) break;
    de += 1000;
  }
  return out;
}
const numerar = (l, campos) => l.forEach(x => campos.forEach(c => { if (x[c] != null) x[c] = +x[c]; }));
async function carregar() {
  const [cfg, pessoas, cats, contas, tx, receber, metas, lembretes, fixas, cobs, wa, regras] = await Promise.all([
    sb.from('gf_config').select('*').maybeSingle(),
    lerTudo('gf_pessoas', 'ordem'), lerTudo('gf_categorias', 'ordem'), lerTudo('gf_contas', 'ordem'),
    lerTudo('gf_lancamentos', 'data'), lerTudo('gf_receber', 'criado_em'), lerTudo('gf_metas', 'criado_em'),
    lerTudo('gf_lembretes', 'vence'), lerTudo('gf_receitas_fixas', 'criado_em'),
    lerTudo('gf_cobrancas', 'criado_em').catch(() => []), sb.from('gf_whatsapp').select('*').maybeSingle(), lerTudo('gf_regras_loja').catch(() => []) ]);
  if (cfg.error) throw cfg.error;
  numerar(tx, ['valor']); numerar(receber, ['valor','pago']); numerar(metas, ['alvo','guardado','mensal']);
  numerar(lembretes, ['valor']); numerar(contas, ['limite']); numerar(fixas, ['valor_esperado']);
  numerar(cobs, ['valor']);
  D = { cfg:cfg.data, pessoas, cats, contas, tx, receber, metas, lembretes, fixas, cobs, regras, wa:(wa && wa.data) || { estado:'desconectado' } };
  if (!D.cfg) {
    const { data, error } = await sb.from('gf_config').insert({ nome:null }).select().single();
    if (error) throw error; D.cfg = data;
  }
  if (!D.pessoas.some(p => p.eu)) {
    const { data, error } = await sb.from('gf_pessoas').insert({ nome:'Eu', eu:true, reembolsa:false, ordem:0 }).select().single();
    if (!error) D.pessoas.unshift(data);
  }
  if (!U.mes) U.mes = mesAberto();
  aplicarTema(D.cfg.tema || 'auto');
}
async function gravar(tabela, linhas) {
  const { data, error } = await sb.from(tabela).insert(linhas).select();
  if (error) throw error; return data;
}
async function alterar(tabela, id, campos) {
  const { data, error } = await sb.from(tabela).update(campos).eq('id', id).select().single();
  if (error) throw error; return data;
}
async function alterarVarios(tabela, ids, campos) {
  const { data, error } = await sb.from(tabela).update(campos).in('id', ids).select();
  if (error) throw error; return data;
}
async function apagar(tabela, ids) {
  const { error } = await sb.from(tabela).delete().in('id', ids);
  if (error) throw error;
}
async function salvarCfg(campos) {
  const { data, error } = await sb.from('gf_config').update(campos).eq('user_id', USUARIO.id).select().single();
  if (error) throw error; D.cfg = data;
}
const trocarNaLista = (lista, novos) => novos.forEach(n => { const i = lista.findIndex(x => x.id === n.id); if (i >= 0) lista[i] = n; else lista.push(n); });
function erro(e) { console.error(e); toast(navigator.onLine === false ? 'Sem internet. Tente de novo quando voltar.' : 'Não deu para salvar: ' + (e.message || e)); }
let ocupado = false;
async function tentar(fn) {
  if (ocupado) return; ocupado = true;
  try { await fn(); } catch (e) { erro(e); } finally { ocupado = false; }
}

/* ================================================================ WhatsApp (servidor) */
async function funcao(nome, acao, extra) {
  const { data, error } = await sb.functions.invoke(nome, { body:Object.assign({ acao }, extra || {}) });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.erro || m; } catch (e) {} throw new Error(m); }
  if (data && data.erro) throw new Error(data.erro);
  return data || {};
}
const pluggy = (acao, extra) => funcao('gf-pluggy', acao, extra);
async function zap(acao, extra) {
  const { data, error } = await sb.functions.invoke('gf-whatsapp', { body:Object.assign({ acao }, extra || {}) });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.erro || m; } catch (e) {} throw new Error(m); }
  if (data && data.erro) throw new Error(data.erro);
  return data || {};
}
async function recarregarCobs() { try { const l = await lerTudo('gf_cobrancas', 'criado_em'); numerar(l, ['valor']); D.cobs = l; } catch (e) {} }
const waLigado = () => D.wa && D.wa.estado === 'conectado';
// mesma regra do servidor: mês seguinte, 1 dia depois do fechamento mais tardio dos cartões que a pessoa usou, 9h
function diaEnvio(pid, k) {
  const f = deveMes(pid, k).itens.map(t => conta(t.conta_id)).filter(c => c.tipo === 'credito' && c.fecha).map(c => +c.fecha);
  return diaNoMes(mkAdd(k, 1), Math.min(28, (f.length ? Math.max(...f) : 0) + 1));
}
/* notificações no celular */
const instalado = () => window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const pushSuportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function estadoPush() {
  if (!pushSuportado()) return ehIphone() && !instalado() ? 'instalar' : 'sem-suporte';
  if (Notification.permission === 'denied') return 'negado';
  try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription();
    return sub && Notification.permission === 'granted' ? 'ligado' : 'desligado'; } catch (e) { return 'desligado'; }
}
function chaveB64(b64) { const p = '='.repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); }
async function ligarPush() {
  const perm = await Notification.requestPermission(); // tem que ser a 1ª coisa do toque (iPhone)
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Você bloqueou as notificações. Libere em Ajustes do celular → Notificações → GCA Finance.' : 'Sem permissão para notificar.');
  const reg = await navigator.serviceWorker.ready;
  const { chave } = await zap('push_chave');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:chaveB64(chave) });
  await zap('push_inscrever', { sub:sub.toJSON(), aparelho:(ehIphone() ? 'iPhone' : navigator.platform || 'aparelho') + ' · ' + new Date().toLocaleDateString('pt-BR') });
}
async function desligarPush() {
  const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
  if (sub) { await zap('push_sair', { endpoint:sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
}
const TIPOS_NOTIF = [['contas','Contas a pagar','Um dia antes e no dia do vencimento'],['faturas','Faturas dos cartões','No dia que fecha e 2 dias antes de vencer, com o total'],
  ['cobrancas','Cobranças pelo WhatsApp','Quando uma cobrança fica pronta para aprovar e quando é enviada'],['receber','Dia combinado de receber','Empréstimos e valores a receber com data'],['metas','Metas','No dia do lembrete de guardar dinheiro']];
const notifOn = t => !D.cfg.notif || D.cfg.notif[t] !== false;
function folhaNotif() { L = { modo:'notif', estado:'...' }; pintarNotif(); estadoPush().then(e => { if (L && L.modo === 'notif') { L.estado = e; pintarNotif(); } }); }
function pintarNotif() {
  const e = L.estado;
  const txt = { '...':['Conferindo…',''], ligado:['Ligadas neste celular','Os avisos chegam mesmo com o app fechado.'], desligado:['Desligadas neste celular','Toque em "Ligar notificações" e depois em Permitir.'],
    negado:['Bloqueadas pelo celular','Libere em Ajustes do celular → Notificações → GCA Finance, depois volte aqui.'],
    instalar:['Instale o app primeiro','No iPhone, as notificações só funcionam no app instalado na Tela de Início (Safari → Compartilhar → Adicionar à Tela de Início). Depois abra pelo ícone.'],
    'sem-suporte':['Este navegador não recebe notificações','Use o app instalado no celular.'] }[e] || ['', ''];
  abrirFolha(cabFolha('Notificações', 'Avisos no celular, mesmo com o app fechado') + `
    <div class="grupo" style="margin-bottom:12px"><div class="cel"><span class="ic ${e === 'ligado' ? 'ok' : ''}">${ic(e === 'ligado' ? 'check' : 'clock')}</span><span class="meio"><b>${txt[0]}</b><small class="wrap">${txt[1]}</small></span></div></div>
    <div class="acoes" style="margin-bottom:16px">${e === 'ligado'
      ? `<button type="button" class="btn" data-a="pushDesligar">Desligar</button><button type="button" class="btn pri" data-a="pushTestar">Enviar uma de teste</button>`
      : e === 'desligado' ? `<button type="button" class="btn pri" style="flex:1" data-a="pushLigar">Ligar notificações</button>` : ''}</div>
    <div class="fld"><span class="l">O que avisar</span><div class="grupo">${TIPOS_NOTIF.map(([k, t, sub]) => tog(notifOn(k), 'notifTipo', k, t, sub)).join('')}</div></div>
    <p class="dica-campo">Os avisos do dia saem a partir das 8h. Cada aviso chega uma vez só. Se usar o app em mais de um celular, ligue em cada um.</p>`);
}
const STATUS_COB = { aguardando:'esperando sua aprovação', aprovada:'na fila para enviar', enviando:'enviando', enviada:'enviada', erro:'não foi', cancelada:'não enviada' };

/* ================================================================ cálculos */
function stats(k) {
  const g = D.tx.filter(t => ehGasto(t) && t.mes === k);
  const r = D.tx.filter(t => t.tipo === 'entrada' && t.mes === k);
  const meus = soma(g.filter(ehMeu)), terc = soma(g.filter(t => !ehMeu(t)));
  const recPropria = soma(r.filter(t => !t.de_pessoa_id)), recTerc = soma(r.filter(t => t.de_pessoa_id));
  const recebida = soma(r.filter(t => !t.de_pessoa_id && t.status === 'PAGO'));
  const metas = k === mesAberto() ? D.metas.filter(m => m.obrigatoria && !m.concluida_em).reduce((s, m) => s + mensalMeta(m), 0) : 0;
  const meta = +D.cfg.meta_gastos || 0;
  const base = meta > 0 ? meta : recPropria;
  return { g, r, meus, terc, recPropria, recTerc, recebida, metas, meta, base, disp: base - meus - metas, pend: soma(g.filter(t => t.status === 'PENDENTE')) };
}
function deveMes(pid, k) {
  const p = pessoa(pid);
  if (p.eu || p.reembolsa === false) return { gasto:0, recebido:0, falta:0, itens:[] };
  const itens = D.tx.filter(t => ehGasto(t) && t.mes === k && t.pessoa_id === pid);
  const gasto = soma(itens), recebido = soma(D.tx.filter(t => t.tipo === 'entrada' && t.mes === k && t.de_pessoa_id === pid));
  return { gasto, recebido, falta: r2(gasto - recebido), itens };
}
function mensalMeta(m) {
  if (m.mensal) return m.mensal;
  if (!m.ate) return 0;
  const n = Math.max(1, mDiff(mesAberto(), m.ate) + 1);
  return r2(Math.max(0, m.alvo - m.guardado) / n);
}
function quemDeve(k) {
  const out = [];
  D.pessoas.forEach(p => { const d = deveMes(p.id, k); if (d.falta > 0.004) out.push({ id:p.id, nome:p.nome, sub:`Gastos de ${mesNome(k)}`, valor:d.falta, tipo:'mes' }); });
  D.receber.filter(r => r.valor - r.pago > 0.004).forEach(r => out.push({ id:r.pessoa_id, nome:pessoa(r.pessoa_id).nome,
    sub:`${r.tipo === 'emprestimo' ? 'Empréstimo' : esc(r.motivo || 'A receber')}${r.ate ? ' · até ' + dBR(r.ate) : ''}`, valor:r2(r.valor - r.pago), tipo:r.tipo }));
  return out.sort((a, b) => b.valor - a.valor);
}
const lojaDe = t => (t.loja || t.descricao || '').replace(/\s*\(\d+\s*\/\s*\d+\)\s*$/, '').trim() || 'Sem descrição';
const grupoDe = t => t.grupo ? D.tx.filter(x => x.grupo === t.grupo).sort((a, b) => a.mes.localeCompare(b.mes)) : [t];
function proximaData(f, k) {
  if (f.regra === 'util') return nDiaUtil(k, f.n, f.sabado);
  if (f.regra === 'ultimo') return ultimoDiaUtil(k);
  return diaNoMes(k, f.dia);
}

/* ================================================================ desenho geral */
const NAV = [ { id:'inicio', n:'Início', i:'home' }, { id:'extrato', n:'Extrato', i:'list' }, { id:'+' },
  { id:'relatorios', n:'Relatórios', i:'chart' }, { id:'mais', n:'Mais', i:'grid' } ];
const EM_MAIS = ['pessoas','metas','contas','lembretes','previsao','ajustes','cadastros'];
function render() {
  if (!D) return;
  const fn = VIEWS[U.tela] || VIEWS.inicio;
  const rol = $('#tela').scrollTop;
  $('#tela').innerHTML = fn();
  $('#tela').scrollTop = rol;
  const atual = EM_MAIS.includes(U.tela) ? 'mais' : U.tela;
  const pend = D.tx.filter(t => t.revisar).length;
  $('#menu').innerHTML = NAV.map(n => n.id === '+'
    ? `<button type="button" class="mi" data-a="lancar" aria-label="Lançar"><span class="mi-mais">${ic('plus','lg')}</span></button>`
    : `<button type="button" class="mi ${atual === n.id ? 'on' : ''}" data-a="${n.id === 'mais' ? 'maisMenu' : 'ir'}" data-v="${n.id}">${ic(n.i)}${n.n}
       ${n.id === 'extrato' && pend ? `<span class="pt">${pend}</span>` : ''}</button>`).join('');
  if (U.tela === 'extrato') pintarLista();
}
function ir(v) { U.tela = v; fecharFolha(); render(); $('#tela').scrollTop = 0; }
function mesbar() {
  const k = U.mes, ab = mesAberto();
  const st = k === ab ? 'aberto' : k < ab ? ic('lock','sm') + 'fechado' : 'ainda não começou';
  return `<div class="mesbar">
    <button type="button" data-a="mes" data-v="-1" aria-label="Mês anterior">${ic('left')}</button>
    <span><b>${mesLabel(k)}</b><small>${st}</small></span>
    <button type="button" data-a="mes" data-v="1" aria-label="Próximo mês">${ic('right')}</button></div>`;
}
function linhaTx(t) {
  const c = conta(t.conta_id);
  const cat = categoria(t.categoria_id);
  const sub = t.tipo === 'entrada' ? `${esc(c.nome)}${t.de_pessoa_id ? ' · de ' + esc(pessoa(t.de_pessoa_id).nome) : ''}`
    : `${esc(c.nome)} · ${t.emprestimo ? 'empréstimo' : esc(cat.nome)}`;
  const tags = [];
  if (t.origem === 'banco') tags.push(`<span class="etq">${ic('link')}banco</span>`);
  if (t.tipo === 'saida' && !t.emprestimo && t.pessoa_id && !pessoa(t.pessoa_id).eu) tags.push(`<span class="etq ac">${esc(pessoa(t.pessoa_id).nome)}</span>`);
  if (t.parcela_de > 1) tags.push(`<span class="etq">${t.parcela_n}/${t.parcela_de}</span>`);
  if (t.status === 'PENDENTE') tags.push(`<span class="etq warn">${t.tipo === 'entrada' ? 'a receber' : 'a pagar'}</span>`);
  if (t.mes !== t.data.slice(0,7)) tags.push(`<span class="etq">conta de ${mesCurto(t.mes)}</span>`);
  const ico = t.tipo === 'entrada' ? `<span class="ic ok">${ic('in')}</span>` : t.emprestimo ? `<span class="ic">${ic('swap')}</span>` : `<span class="ic">${ic(cat.icone || 'bag')}</span>`;
  return `<button type="button" class="cel" data-a="tx" data-v="${t.id}">${ico}
    <span class="meio"><b>${esc(t.descricao || cat.nome)}</b><small>${sub}</small></span>
    <span class="fim"><span class="valor ${t.tipo === 'entrada' ? 'v-in' : ''}">${t.tipo === 'entrada' ? '+ ' : ''}${BRL(t.valor)}</span>${tags.length ? `<span class="tags">${tags.join('')}</span>` : ''}</span></button>`;
}
function tog(on, a, v, titulo, sub) {
  return `<button type="button" class="cel tg" data-a="${a}" data-v="${v || ''}" role="switch" aria-checked="${!!on}">
    <span class="meio"><span class="t">${titulo}</span>${sub ? `<small class="wrap">${sub}</small>` : ''}</span><span class="tog ${on ? 'on' : ''}"></span></button>`;
}
const vazio = (txt, i) => `<div class="vazio"><span class="ic">${ic(i || 'inbox')}</span>${txt}</div>`;

/* ================================================================ telas */
const VIEWS = {};

VIEWS.inicio = () => {
  const k = U.mes, s = stats(k), ab = mesAberto(), aberto = k === ab;
  const usado = s.meus + s.metas, barra = s.base > 0 ? Math.min(100, usado / s.base * 100) : (usado ? 100 : 0);
  const ultimos = D.tx.filter(t => ehGasto(t) && t.mes === k && t.data <= hoje()).sort((a, b) => b.data.localeCompare(a.data) || (b.criado_em || '').localeCompare(a.criado_em || '')).slice(0, 5);
  const receber = quemDeve(k).slice(0, 4);
  const lemb = proximosLembretes().slice(0, 4);
  const virou = mesHoje() > ab;
  const nome = (D.cfg.nome || '').trim();
  // mês que ainda não começou: previsão com as receitas já lançadas para ele
  const futuro = k > ab, metasF = futuro ? D.metas.filter(m => m.obrigatoria && !m.concluida_em && (!m.ate || m.ate >= k)).reduce((a, m) => a + mensalMeta(m), 0) : 0;
  const prev = futuro && s.base > 0 ? r2(s.base - s.meus - metasF) : null;
  return `
  <div class="cab"><div><h1>${nome ? 'Olá, ' + esc(nome.split(' ')[0]) : 'Olá'}</h1><p>${cap(diaSem(hoje()))}, ${+hoje().slice(8)} de ${MESN[new Date().getMonth()]}</p></div></div>
  ${mesbar()}
  <section class="hero" aria-label="Resumo do mês">
    <div class="rot">${futuro ? (prev !== null ? 'Previsto para sobrar' : 'Já comprometido neste mês') : aberto ? (s.meta > 0 ? 'Disponível da sua meta de gastos' : 'Disponível para gastar') : 'Sobrou no mês'}</div>
    <div class="big ${(prev !== null ? prev : futuro ? 0 : s.disp) < 0 ? 'neg' : ''}">${futuro ? BRL(prev !== null ? prev : s.meus) : BRL(s.disp)}</div>
    ${futuro && prev === null ? `<p class="dica-campo" style="margin:-4px 0 10px">Lance as receitas previstas deste mês (salário e outras) para ver quanto vai sobrar.</p>` : ''}
    <div class="barra"><i style="width:${barra.toFixed(1)}%"></i></div>
    <div class="tres">
      <div><small>${s.meta > 0 ? 'Meta de gastos' : 'Receitas'}</small><b>${BRL(s.base)}</b></div>
      <div><small>Seus gastos</small><b>${BRL(s.meus)}</b></div>
      <div><small>Metas</small><b>${BRL(futuro ? metasF : s.metas)}</b></div>
    </div>
    <button type="button" class="link" data-a="calc">Como é calculado</button>
  </section>
  ${aberto || virou ? `<div class="faixa-mes">${ic('calendar','sm')}<span>${virou
      ? `O mês virou e <b>${mesNome(ab)}</b> ainda está aberto. O que você lançar continua indo para ${mesNome(ab)} até fechar.`
      : `${cap(mesNome(ab))} está aberto. O que você lançar entra nele até você fechar.`}</span>
    <button type="button" class="link" data-a="fecharMes">Fechar ${mesNome(ab)}</button></div>` : ''}
  ${k < ab && k === mkAdd(ab, -1) ? `<div class="faixa-mes">${ic('lock','sm')}<span>${cap(mesNome(k))} está fechado.</span><button type="button" class="link" data-a="reabrir" data-v="${k}">Reabrir</button></div>` : ''}

  ${blocoCobrancas()}
  ${blocoFaturas(k)}

  <div class="sec"><div class="sec-t"><h2>Últimos gastos</h2><button type="button" class="link" data-a="ir" data-v="extrato">Ver extrato</button></div>
    <div class="grupo">${ultimos.map(linhaTx).join('') || vazio('Nenhum gasto neste mês ainda.', 'list')}</div></div>

  ${receber.length ? `<div class="sec"><div class="sec-t"><h2>A receber</h2><button type="button" class="link" data-a="ir" data-v="pessoas">Pessoas</button></div>
    <div class="grupo">${receber.map(r => `<button type="button" class="cel" data-a="ir" data-v="pessoas"><span class="ic">${ic('user')}</span>
      <span class="meio"><b>${esc(r.nome)}</b><small>${r.sub}</small></span><span class="valor">${BRL(r.valor)}</span></button>`).join('')}</div></div>` : ''}

  ${lemb.length ? `<div class="sec"><div class="sec-t"><h2>Próximos dias</h2><button type="button" class="link" data-a="ir" data-v="lembretes">Lembretes</button></div>
    <div class="grupo">${lemb.map(linhaLembrete).join('')}</div></div>` : ''}

  ${D.metas.filter(m => !m.concluida_em).length ? `<div class="sec"><div class="sec-t"><h2>Metas</h2><button type="button" class="link" data-a="ir" data-v="metas">Ver metas</button></div>
    <div class="grupo">${D.metas.filter(m => !m.concluida_em).map(linhaMeta).join('')}</div></div>` : ''}

  ${dicasHtml(k)}`;
};
function linhaMeta(m) {
  const p = Math.min(100, m.guardado / m.alvo * 100);
  return `<button type="button" class="cel" data-a="meta" data-v="${m.id}"><span class="ic">${ic('target')}</span>
    <span class="meio"><b>${esc(m.nome)}</b><small>${BRL(m.guardado)} de ${BRL(m.alvo)}${m.obrigatoria ? ' · obrigatória' : ''}</small>
    <span class="barra ${p >= 100 ? 'ok' : ''}" style="margin-top:7px;height:6px"><i style="width:${p.toFixed(1)}%"></i></span></span>
    <span class="valor">${Math.round(p)}%</span></button>`;
}
function dicasHtml(k) {
  const d = [];
  const s = stats(k);
  if (k === mesAberto() && s.base > 0) {
    const fr = (s.meus + s.metas) / s.base;
    if (fr >= 0.8 && fr < 1) d.push(`Você já usou ${Math.round(fr * 100)}% do que tinha para gastar em ${mesNome(k)}.`);
    if (fr >= 1) d.push(`Seus gastos de ${mesNome(k)} passaram do disponível em ${BRL(s.meus + s.metas - s.base)}.`);
  }
  const ant = [1,2,3].map(i => mkAdd(k, -i));
  const media = c => ant.reduce((a, m) => a + soma(D.tx.filter(t => ehGasto(t) && ehMeu(t) && t.mes === m && t.categoria_id === c)), 0) / 3;
  const porCat = {}; s.g.filter(ehMeu).forEach(t => { porCat[t.categoria_id] = (porCat[t.categoria_id] || 0) + t.valor; });
  Object.entries(porCat).forEach(([c, v]) => { const m = media(c); if (m > 50 && v > m * 1.3) d.push(`Gastos com ${esc(categoria(c).nome)}: ${BRL(v)} neste mês, ${pct(Math.round((v - m) / m * 100))} em relação à média dos 3 meses anteriores.`); });
  if (s.pend > 0 && k < mesAberto()) d.push(`Ainda há ${BRL(s.pend)} marcados como a pagar em ${mesNome(k)}.`);
  if (!d.length) return '';
  return `<div class="sec"><div class="dica"><span class="ic ac">${ic('bulb')}</span><div class="meio"><b>Dica</b>${d.slice(0, 2).map(x => `<p>${x}</p>`).join('')}
    <button type="button" class="link" data-a="ir" data-v="relatorios" style="margin-top:6px">Ver relatórios</button></div></div></div>`;
}
function proximosLembretes() {
  const out = [];
  D.lembretes.filter(l => !l.pago_em).forEach(l => out.push({ tipo:'conta', nome:l.nome, data:l.vence, valor:l.valor, info:l.debito_auto ? 'débito automático' : '', id:l.id }));
  D.receber.filter(r => r.ate && r.valor - r.pago > 0.004).forEach(r => out.push({ tipo:r.tipo === 'emprestimo' ? 'emprestimo' : 'receber',
    nome:(r.tipo === 'emprestimo' ? 'Cobrar ' : 'Receber de ') + pessoa(r.pessoa_id).nome, data:r.ate, valor:r2(r.valor - r.pago), info:r.motivo || '' }));
  D.contas.filter(c => c.tipo === 'credito' && c.fecha && c.ativo !== false).forEach(c => {
    let d = diaNoMes(mesHoje(), c.fecha); if (d < hoje()) d = diaNoMes(mkAdd(mesHoje(), 1), c.fecha);
    out.push({ tipo:'fatura', nome:`Fatura ${c.nome} fecha`, data:d, info:c.vence ? 'vence dia ' + c.vence : '' }); });
  D.fixas.filter(f => f.ativo !== false).forEach(f => { let d = proximaData(f, mesHoje()); if (d < hoje()) d = proximaData(f, mkAdd(mesHoje(), 1));
    out.push({ tipo:'salario', nome:f.nome, data:d, valor:f.valor_esperado, info:'receita' }); });
  D.metas.filter(m => !m.concluida_em && m.dia_lembrete).forEach(m => { let d = diaNoMes(mesHoje(), m.dia_lembrete); if (d < hoje()) d = diaNoMes(mkAdd(mesHoje(), 1), m.dia_lembrete);
    out.push({ tipo:'meta', nome:'Guardar para ' + m.nome, data:d, valor:mensalMeta(m), info:m.obrigatoria ? 'meta obrigatória' : '' }); });
  return out.sort((a, b) => a.data.localeCompare(b.data));
}
function linhaLembrete(l) {
  const ico = { conta:'zap', fatura:'card', salario:'in', meta:'target', emprestimo:'swap', receber:'coins' }[l.tipo] || 'clock';
  const dias = Math.round((new Date(l.data + 'T12:00:00') - new Date(hoje() + 'T12:00:00')) / 864e5);
  const quando = dias < 0 ? `venceu há ${-dias} ${dias === -1 ? 'dia' : 'dias'}` : dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`;
  const tag = l.id ? `data-a="lembrete" data-v="${l.id}"` : '';
  return `<${l.id ? 'button type="button"' : 'div'} class="cel" ${tag}><span class="ic ${l.tipo === 'salario' ? 'ok' : dias < 0 ? 'warn' : ''}">${ic(ico)}</span>
    <span class="meio"><b>${esc(l.nome)}</b><small>${diaSem(l.data)} ${dBR(l.data)} · ${quando}${l.info ? ' · ' + esc(l.info) : ''}</small></span>
    ${l.valor ? `<span class="valor">${BRL(l.valor)}</span>` : ''}</${l.id ? 'button' : 'div'}>`;
}

/* ---------------------------------------------------------------- extrato */
VIEWS.extrato = () => {
  const contasUsadas = [...new Set(D.tx.filter(t => t.mes === U.mes).map(t => t.conta_id))].filter(Boolean);
  const pessoasUsadas = [...new Set(D.tx.filter(t => t.mes === U.mes).flatMap(t => [t.pessoa_id, t.de_pessoa_id]))].filter(id => id && !pessoa(id).eu);
  const fl = U.f;
  fl.contas.filter(id => !contasUsadas.includes(id)).forEach(id => contasUsadas.push(id));
  if (fl.quem.length > 10 && !pessoasUsadas.includes(fl.quem)) pessoasUsadas.push(fl.quem);
  const cred = ativos(D.contas).filter(c => c.tipo === 'credito').map(c => c.id);
  const chip = (on, a, v, txt) => `<button type="button" class="chip ${on ? 'on' : ''}" data-a="${a}" data-v="${v}">${txt}</button>`;
  const nRev = D.tx.filter(t => t.revisar).length;
  if (fl.tipo === 'revisar' && !nRev) fl.tipo = 'todos';
  return `
  <div class="cab"><div><h1>Extrato</h1><p>Tudo o que entrou e saiu</p></div></div>
  ${mesbar()}
  <label class="busca">${ic('search','sm')}<input id="q" type="search" placeholder="Buscar descrição ou valor" value="${esc(fl.q)}" aria-label="Buscar"></label>
  <div class="chips rola">${[['todos','Todos'],['gastos','Gastos'],['receitas','Receitas'],['pendentes','A pagar'],['emprestimos','Empréstimos']].concat(nRev ? [['revisar', `Para revisar (${nRev})`]] : [])
    .map(([v, n]) => `<button type="button" class="chip ${fl.tipo === v ? 'on' : ''}" data-a="filtro" data-v="${v}">${n}</button>`).join('')}</div>
  ${fl.tipo === 'revisar' ? `<div class="faixa-mes">${ic('link','sm')}<span>Lançamentos que vieram do banco e precisam de um olhar: categoria, de quem é ou se é seu mesmo. Todos os meses.</span><button type="button" class="link" data-a="revisarTodos">Marcar todos como revisados</button></div>` : ''}
  <div class="filtro-rot">Cartões e contas${fl.contas.length ? ` <small>· ${fl.contas.length} ${fl.contas.length === 1 ? 'escolhido' : 'escolhidos'}</small>` : ''}</div>
  <div class="chips rola">${chip(!fl.contas.length, 'filtroConta', '', 'Todos')}${cred.length > 1 && D.contas.some(c => c.tipo !== 'credito') ? chip(fl.contas.length === cred.length && cred.every(id => fl.contas.includes(id)), 'filtroConta', '*cred', 'Só cartões') : ''}${contasUsadas.map(id => chip(fl.contas.includes(id), 'filtroConta', id, selo(conta(id)) + esc(conta(id).nome))).join('')}</div>
  <div class="filtro-rot">De quem</div>
  <div class="chips rola">${chip(fl.quem === 'todos', 'filtroQuem', 'todos', 'Todos')}${chip(fl.quem === 'meus', 'filtroQuem', 'meus', 'Só minhas')}${chip(fl.quem === 'outros', 'filtroQuem', 'outros', 'Dos outros')}${pessoasUsadas.map(id => chip(fl.quem === id, 'filtroQuem', id, ic('user') + esc(pessoa(id).nome))).join('')}</div>
  <div id="resumoLista" style="margin-top:12px"></div>
  <div id="lista"></div>`;
};
function filtrarLista() {
  const q = U.f.q.trim().toLowerCase(), f = U.f.tipo;
  let l = f === 'revisar' ? D.tx.filter(t => t.revisar) : D.tx.filter(t => t.mes === U.mes);
  if (f === 'gastos') l = l.filter(ehGasto);
  if (f === 'receitas') l = l.filter(t => t.tipo === 'entrada');
  if (f === 'pendentes') l = l.filter(t => t.status === 'PENDENTE');
  if (f === 'outros') l = l.filter(t => t.tipo === 'saida' && !ehMeu(t));
  if (f === 'emprestimos') l = l.filter(t => t.emprestimo);
  if (U.f.contas.length) l = l.filter(t => U.f.contas.includes(t.conta_id));
  // "minhas": gastos meus (sem empréstimo) e receitas que não vieram de outra pessoa
  const minha = t => t.tipo === 'saida' ? ehMeu(t) && !t.emprestimo : !t.de_pessoa_id;
  if (U.f.quem === 'meus') l = l.filter(minha);
  else if (U.f.quem === 'outros') l = l.filter(t => !minha(t));
  else if (U.f.quem !== 'todos') l = l.filter(t => t.pessoa_id === U.f.quem || t.de_pessoa_id === U.f.quem);
  if (q) l = l.filter(t => (t.descricao + ' ' + (t.bruto || '') + ' ' + categoria(t.categoria_id).nome + ' ' + t.valor.toFixed(2).replace('.', ',')).toLowerCase().includes(q));
  // mais recente primeiro: data do gasto e, no mesmo dia, o último lançado
  return l.sort((a, b) => b.data.localeCompare(a.data) || (b.criado_em || '').localeCompare(a.criado_em || '') || b.valor - a.valor);
}
function pintarLista() {
  const el = $('#lista'); if (!el) return;
  const l = filtrarLista();
  const sai = soma(l.filter(t => t.tipo === 'saida')), ent = soma(l.filter(t => t.tipo === 'entrada'));
  $('#resumoLista').innerHTML = l.length ? `<div class="total-filtro">
      <div><small>Saídas</small><b class="num">${BRL(sai)}</b></div>
      ${ent ? `<div><small>Entradas</small><b class="num v-in">${BRL(ent)}</b></div><div><small>Resultado</small><b class="num ${ent - sai < 0 ? 'v-bad' : ''}">${BRL(ent - sai)}</b></div>` : ''}
    </div><div class="dica-campo" style="margin-top:6px">${l.length} ${l.length === 1 ? 'lançamento' : 'lançamentos'} no filtro${U.f.tipo === 'revisar' ? ' (todos os meses)' : ' de ' + mesNome(U.mes)}</div>` : '';
  if (!l.length) { el.innerHTML = vazio('Nada encontrado neste mês com esse filtro.', 'search'); return; }
  const dias = {}; l.forEach(t => (dias[t.data] = dias[t.data] || []).push(t));
  el.innerHTML = Object.keys(dias).map(d => { const tot = soma(dias[d].filter(t => t.tipo === 'saida'));
    return `<div class="dia"><span>${diaSem(d)}, ${dLabel(d)}</span><span class="num">${tot ? BRL(tot) : ''}</span></div>
      <div class="grupo">${dias[d].map(linhaTx).join('')}</div>`; }).join('');
}

/* ---------------------------------------------------------------- relatórios */
function mesesDisponiveis() {
  const ms = [...new Set(D.tx.filter(t => t.mes <= mesAberto()).map(t => t.mes))].sort();
  return ms.length ? ms : [mesAberto()];
}
function mesesDoPeriodo() {
  const ab = mesAberto(), p = U.rel.periodo;
  if (p === 'mes') return [ab];
  if (p === '3m') return [-2,-1,0].map(i => mkAdd(ab, i));
  if (p === '6m') return [-5,-4,-3,-2,-1,0].map(i => mkAdd(ab, i));
  if (p === '12m') return Array.from({ length:12 }, (_, i) => mkAdd(ab, i - 11));
  let a = U.rel.de || mkAdd(ab, -2), b = U.rel.ate || ab; if (a > b) [a, b] = [b, a];
  const n = mDiff(a, b); return Array.from({ length:n + 1 }, (_, i) => mkAdd(a, i));
}
function baseRel(meses) {
  return D.tx.filter(t => ehGasto(t) && meses.includes(t.mes) && (U.rel.quem === 'todos' || ehMeu(t))
    && (U.rel.cat === 'ALL' || U.rel.por === 'cat' || t.categoria_id === U.rel.cat));
}
function chaveRel(t) {
  const p = U.rel.por;
  if (p === 'cat') { const c = categoria(t.categoria_id); return { k:'c' + t.categoria_id, n:c.nome, i:c.icone || 'bag' }; }
  if (p === 'pessoa') return { k:'p' + t.pessoa_id, n:nomePessoa(t.pessoa_id), i:'user' };
  if (p === 'conta') { const c = conta(t.conta_id); return { k:'k' + t.conta_id, n:c.nome, i:iconeConta(c), c }; }
  const n = lojaDe(t); return { k:'l' + n.toLowerCase(), n, i:'store' };
}
VIEWS.relatorios = () => {
  const meses = mesesDoPeriodo(), base = baseRel(meses), total = soma(base);
  const n = meses.length, ant = Array.from({ length:n }, (_, i) => mkAdd(meses[0], i - n));
  const totAnt = soma(baseRel(ant));
  const comp = totAnt ? `<span class="etq ${total > totAnt ? 'warn' : 'ok'}">${pct(Math.round((total - totAnt) / totAnt * 1000) / 10)} que ${n === 1 ? 'o mês anterior' : `os ${n} meses anteriores`}</span>` : '';
  const grupos = {};
  base.forEach(t => { const c = chaveRel(t); const g = grupos[c.k] = grupos[c.k] || { ...c, total:0, qtd:0 }; g.total += t.valor; g.qtd++; });
  const lista = Object.values(grupos).sort((a, b) => b.total - a.total);
  const maxG = lista.length ? lista[0].total : 1;
  const disp = mesesDisponiveis();
  return `
  <div class="cab"><div><h1>Relatórios</h1><p>${n === 1 ? mesLabel(meses[0]) : `${cap(mesCurto(meses[0]))}/${meses[0].slice(2,4)} a ${mesCurto(meses[n - 1])}/${meses[n - 1].slice(2,4)}`}</p></div>
    <button type="button" class="btn fino" data-a="csvRel">${ic('download','sm')}Planilha</button></div>
  <div class="chips rola" style="margin-bottom:10px">${[['mes','Este mês'],['3m','3 meses'],['6m','6 meses'],['12m','12 meses'],['pers','Escolher']]
    .map(([v, t]) => `<button type="button" class="chip ${U.rel.periodo === v ? 'on' : ''}" data-a="rel" data-v="periodo:${v}">${t}</button>`).join('')}</div>
  ${U.rel.periodo === 'pers' ? `<div class="linha2" style="margin-bottom:10px">
    <div class="fld" style="margin:0"><label for="relDe">De</label><select id="relDe" class="txt" data-c="relDe">${disp.map(m => `<option value="${m}" ${m === (U.rel.de || meses[0]) ? 'selected' : ''}>${mesLabel(m)}</option>`).join('')}</select></div>
    <div class="fld" style="margin:0"><label for="relAte">Até</label><select id="relAte" class="txt" data-c="relAte">${disp.map(m => `<option value="${m}" ${m === (U.rel.ate || meses[n - 1]) ? 'selected' : ''}>${mesLabel(m)}</option>`).join('')}</select></div></div>` : ''}
  <div class="seg" style="margin-bottom:10px">${[['cat','Categoria'],['loja','Descrição'],['pessoa','Pessoa'],['conta','Cartão']]
    .map(([v, t]) => `<button type="button" class="${U.rel.por === v ? 'on' : ''}" data-a="rel" data-v="por:${v}">${t}</button>`).join('')}</div>
  ${U.rel.por !== 'cat' ? `<div class="chips rola" style="margin-bottom:6px"><button type="button" class="chip ${U.rel.cat === 'ALL' ? 'on' : ''}" data-a="rel" data-v="cat:ALL">Todas as categorias</button>
    ${ativos(D.cats).map(c => `<button type="button" class="chip ${U.rel.cat === c.id ? 'on' : ''}" data-a="rel" data-v="cat:${c.id}">${ic(c.icone || 'bag')}${esc(c.nome)}</button>`).join('')}</div>` : ''}
  <section class="hero" style="margin-top:12px">
    <div class="rot">Você gastou${U.rel.cat !== 'ALL' && U.rel.por !== 'cat' ? ' em ' + esc(categoria(U.rel.cat).nome) : ''}</div>
    <div class="kpi"><div class="big">${BRL(total)}</div>${comp}</div>
    <div class="dica-campo" style="margin-top:4px">${base.length} ${base.length === 1 ? 'compra' : 'compras'} · ${n > 1 ? 'média de ' + BRL(total / n) + ' por mês · ' : ''}${U.rel.quem === 'meus' ? 'só os seus gastos' : 'incluindo os de outras pessoas'}</div>
    ${grafico(meses)}
  </section>
  <div style="margin-top:6px">${tog(U.rel.quem === 'todos', 'relQuem', '', 'Incluir gastos de outras pessoas', 'O que quem te reembolsa comprou nos seus cartões')}</div>
  <div class="sec"><div class="sec-t"><h2>${{ cat:'Por categoria', loja:'Por descrição', pessoa:'Por pessoa', conta:'Por cartão e conta' }[U.rel.por]}</h2><span class="muted" style="font-size:13px">${lista.length} no total</span></div>
    <div class="grupo">${lista.length ? lista.map(g => `<button type="button" class="cel" data-a="grupoRel" data-v="${esc(g.k)}">${g.c && (g.c.logo || g.c.sigla) ? selo(g.c, 38) : `<span class="ic">${ic(g.i)}</span>`}
      <span class="meio rank"><span class="t">${esc(g.n)}</span><small>${g.qtd} ${g.qtd === 1 ? 'compra' : 'compras'} · média ${BRL(g.total / g.qtd)}</small>
        <span class="bt"><i style="width:${(g.total / maxG * 100).toFixed(1)}%"></i></span></span>
      <span class="fim"><span class="valor">${BRL(g.total)}</span><small class="muted" style="font-size:12px">${total ? Math.round(g.total / total * 100) : 0}%</small></span></button>`).join('')
      : vazio('Nenhum gasto com esses filtros.', 'chart')}</div></div>
  ${U.rel.por === 'loja' ? `<p class="dica-campo" style="margin-top:8px">Por enquanto o agrupamento é pela descrição que você digitou. Quando os lançamentos vierem do banco, vai ser pela loja.</p>` : ''}`;
};
function grafico(meses) {
  const ult = meses[meses.length - 1];
  const serie = Array.from({ length:Math.max(6, meses.length) }, (_, i) => mkAdd(ult, i - Math.max(6, meses.length) + 1)).slice(-12);
  const vals = serie.map(m => soma(baseRel([m])));
  const max = Math.max(1, ...vals);
  const passo = [100, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000].find(p => max / p <= 4) || 100000;
  const topo = Math.ceil(max / passo) * passo;
  const W = 320, H = 150, esq = 58, base = 122, alt = 108, larg = (W - esq - 4) / serie.length;
  const y = v => base - v / topo * alt;
  const ticks = []; for (let v = 0; v <= topo + 0.1; v += passo) ticks.push(v);
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gastos mês a mês">
    ${ticks.map(v => `<line class="grade" x1="${esq}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}"/><text x="${esq - 6}" y="${y(v) + 3.5}" text-anchor="end">${kfmt(v)}</text>`).join('')}
    ${serie.map((m, i) => { const x = esq + i * larg + larg * 0.2, w = larg * 0.6, h = Math.max(1.5, base - y(vals[i])), sel = meses.includes(m);
      return `<rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3" style="fill:${sel ? 'var(--accent)' : 'var(--line)'}"><title>${mesLabel(m)}: ${BRL(vals[i])}</title></rect>
        <text x="${(x + w / 2).toFixed(1)}" y="${base + 16}" text-anchor="middle" style="${sel ? 'fill:var(--fg);font-weight:600' : ''}">${mesCurto(m)}</text>`; }).join('')}
  </svg>`;
}

/* ---------------------------------------------------------------- pessoas */
VIEWS.pessoas = () => {
  const k = U.mes;
  const linhas = D.pessoas.filter(p => !p.eu && p.reembolsa !== false).map(p => ({ p, ...deveMes(p.id, k) })).filter(r => r.gasto > 0 || r.recebido > 0)
    .sort((a, b) => b.gasto - a.gasto);
  const tot = linhas.reduce((s, r) => s + r.gasto, 0), rec = linhas.reduce((s, r) => s + r.recebido, 0), falta = linhas.reduce((s, r) => s + Math.max(0, r.falta), 0);
  const abertos = D.receber.filter(r => r.valor - r.pago > 0.004), quitados = D.receber.filter(r => r.valor - r.pago <= 0.004).slice(-5);
  return `
  <div class="cab"><div><h1>Pessoas</h1><p>Quem usou seus cartões, empréstimos e cobranças</p></div>
    <button type="button" class="btn fino" data-a="lancar" data-v="emprestei">${ic('plus','sm')}Novo</button></div>
  ${mesbar()}
  ${tot > 0 ? `<section class="hero"><div class="tres" style="margin-top:0">
    <div><small>Gastaram</small><b>${BRL(tot)}</b></div><div><small>Já pagaram</small><b class="v-in">${BRL(rec)}</b></div><div><small>Falta</small><b>${BRL(falta)}</b></div></div></section>` : ''}
  <div class="sec"><div class="sec-t"><h2>Gastos de ${mesNome(k)}</h2></div>
  ${linhas.length ? linhas.map(r => `<article class="meta-card">
      <div class="meta-top"><div><b>${esc(r.p.nome)}</b><div class="dica-campo">${r.itens.length} ${r.itens.length === 1 ? 'compra' : 'compras'}${cartoesDono(r.p.id)}${r.p.telefone ? '' : ' · sem WhatsApp cadastrado'}</div></div>
        <div class="fim"><span class="valor" style="font-size:18px">${r.falta > 0.004 ? BRL(r.falta) : 'quitado'}</span><small class="muted" style="font-size:12px">${r.falta > 0.004 ? 'falta' : ''}</small></div></div>
      <div class="barra ${r.falta <= 0.004 ? 'ok' : ''}"><i style="width:${r.gasto ? Math.min(100, r.recebido / r.gasto * 100).toFixed(1) : 100}%"></i></div>
      <div class="dica-campo">Gastou ${BRL(r.gasto)} · já pagou ${BRL(r.recebido)}</div>
      ${r.p.cobrar_auto ? (() => { const c = (D.cobs || []).find(x => x.pessoa_id === r.p.id && x.mes === k);
        return `<div class="dica-campo">${ic('msg','sm')} WhatsApp automático: ${c ? STATUS_COB[c.status] + (c.status === 'enviada' && c.enviado_em ? ' em ' + new Date(c.enviado_em).toLocaleDateString('pt-BR') : '') : r.falta > 0.004 ? 'sai ' + diaSem(diaEnvio(r.p.id, k)) + ' ' + dBR(diaEnvio(r.p.id, k)) + ' às 9h' : 'nada a cobrar'}</div>`; })() : ''}
      <div class="linha-acoes">
        ${r.falta > 0.004 ? `<button type="button" class="btn fino pri" data-a="recebi" data-v="${r.p.id}">${ic('in','sm')}Recebi ${BRL(r.falta)}</button>` : ''}
        <button type="button" class="btn fino" data-a="cobrar" data-v="${r.p.id}">${ic('msg','sm')}Cobrar</button>
        <button type="button" class="btn fino" data-a="compras" data-v="${r.p.id}">Ver compras</button></div>
    </article>`).join('') : `<div class="grupo">${vazio(`Ninguém usou seus cartões em ${mesNome(k)}.`, 'users')}</div>`}</div>

  <div class="sec"><div class="sec-t"><h2>Empréstimos e a receber</h2></div>
    ${abertos.length ? abertos.map(cartaoReceber).join('') : `<div class="grupo">${vazio('Nenhum empréstimo ou valor a receber em aberto.', 'coins')}</div>`}
    ${quitados.length ? `<div class="sec-t" style="margin-top:14px"><h2>Quitados</h2></div><div class="grupo">${quitados.map(r => `<div class="cel"><span class="ic ok">${ic('check')}</span><span class="meio"><b>${esc(pessoa(r.pessoa_id).nome)}</b><small>${esc(r.motivo || (r.tipo === 'emprestimo' ? 'Empréstimo' : 'A receber'))}</small></span><span class="valor">${BRL(r.valor)}</span></div>`).join('')}</div>` : ''}
  </div>
  <p class="dica-campo" style="margin-top:12px">Quem aparece aqui é quem está marcado como "me reembolsa" em Ajustes → Pessoas.</p>`;
};
function cartoesDono(pid) {
  const cs = D.contas.filter(c => c.dono_pessoa_id === pid && c.ativo !== false);
  return cs.length ? ' · cartão ' + cs.map(c => esc(c.nome)).join(', ') + ' é dela(e)' : '';
}
function cartaoReceber(r) {
  const f = r2(r.valor - r.pago), p = r.pago / r.valor * 100;
  const atrasado = r.ate && r.ate < hoje();
  return `<article class="meta-card">
    <div class="meta-top"><div><b>${esc(pessoa(r.pessoa_id).nome)}</b> <span class="etq ${r.tipo === 'emprestimo' ? 'warn' : ''}">${r.tipo === 'emprestimo' ? 'emprestei' : 'a receber'}</span>
      <div class="dica-campo">${esc(r.motivo || '')}${r.ate ? `${r.motivo ? ' · ' : ''}${atrasado ? 'venceu' : 'combinado até'} ${diaSem(r.ate)} ${dBR(r.ate)}` : ''}</div></div>
      <div class="fim"><span class="valor" style="font-size:18px">${BRL(f)}</span>${r.pago ? `<small class="muted" style="font-size:12px">de ${BRL(r.valor)}</small>` : ''}</div></div>
    <div class="barra"><i style="width:${p.toFixed(1)}%"></i></div>
    <div class="linha-acoes"><button type="button" class="btn fino pri" data-a="receberPg" data-v="${r.id}">${ic('in','sm')}Recebi</button>
      <button type="button" class="btn fino" data-a="cobrarReceber" data-v="${r.id}">${ic('msg','sm')}Cobrar</button>
      <button type="button" class="btn fino" data-a="editarReceber" data-v="${r.id}">Editar</button></div>
  </article>`;
}

/* ---------------------------------------------------------------- metas */
VIEWS.metas = () => {
  const ativas = D.metas.filter(m => !m.concluida_em), feitas = D.metas.filter(m => m.concluida_em);
  return `
  <div class="cab"><div><h1>Metas</h1><p>Junte dinheiro com um plano</p></div>
    <button type="button" class="btn fino pri" data-a="novaMeta">${ic('plus','sm')}Nova meta</button></div>
  ${ativas.length ? ativas.map(m => { const p = Math.min(100, m.guardado / m.alvo * 100), mens = mensalMeta(m);
    const fim = m.mensal ? mkAdd(mesAberto(), Math.max(0, Math.ceil((m.alvo - m.guardado) / m.mensal) - 1)) : m.ate;
    return `<button type="button" class="meta-card" data-a="meta" data-v="${m.id}">
      <div class="meta-top"><div><b>${esc(m.nome)}</b><div class="dica-campo">${BRL(m.guardado)} de ${BRL(m.alvo)}</div></div>
        <span class="etq ${m.obrigatoria ? 'ac' : ''}">${m.obrigatoria ? ic('lock') + 'obrigatória' : 'opcional'}</span></div>
      <div class="barra"><i style="width:${p.toFixed(1)}%"></i></div>
      <div class="dica-campo">${mens ? `Guardar <b class="num" style="color:var(--fg)">${BRL(mens)}</b> por mês${fim ? ' até ' + mesLabel(fim).toLowerCase() : ''}` : 'Sem plano mensal'}${m.dia_lembrete ? ' · lembrete dia ' + m.dia_lembrete : ''}</div>
    </button>`; }).join('') : `<div class="grupo">${vazio('Nenhuma meta ainda. Toque em "Nova meta" para começar.', 'target')}</div>`}
  ${feitas.length ? `<div class="sec"><div class="sec-t"><h2>Alcançadas</h2></div><div class="grupo">${feitas.map(linhaMeta).join('')}</div></div>` : ''}
  <p class="dica-campo" style="margin-top:14px">Meta obrigatória funciona como conta fixa: o valor do mês sai do "Disponível para gastar". A opcional fica só como plano e lembrete.</p>`;
};

/* ---------------------------------------------------------------- contas e cartões */
VIEWS.contas = () => {
  const k = U.mes, cs = ativos(D.contas);
  const totalMes = soma(D.tx.filter(t => t.tipo === 'saida' && t.mes === k));
  return `
  <div class="cab"><div><h1>Cartões e contas</h1><p>Faturas e regras de cada um</p></div>
    <button type="button" class="btn fino" data-a="editarConta" data-v="">${ic('plus','sm')}Novo</button></div>
  ${mesbar()}
  ${faturasMes(k).length > 1 ? `<div class="faixa-mes">${ic('card','sm')}<span>Total das faturas de ${mesNome(k)}: <b>${BRL(soma(faturasMes(k).map(f => ({ valor:f.tot }))))}</b></span></div>` : ''}
  ${cs.map(c => { const l = D.tx.filter(t => t.tipo === 'saida' && t.conta_id === c.id && t.mes === k), tot = soma(l);
    const porP = {}; l.forEach(t => { const n = nomePessoa(t.pessoa_id); porP[n] = (porP[n] || 0) + t.valor; });
    const dono = c.dono_pessoa_id && !pessoa(c.dono_pessoa_id).eu ? pessoa(c.dono_pessoa_id).nome : null;
    const cartao = c.tipo === 'credito' ? `<div class="cartao-vis" style="background:linear-gradient(135deg, ${c.cor || '#2a2f45'}, ${c.cor ? c.cor + 'cc' : '#151824'});color:${textoSobre(c.cor || '#2a2f45')}">
        <div class="cv-top">${selo(c, 34)}<span>${esc(c.nome)}</span></div>
        <div class="cv-num">•••• ${esc(c.final || '····')}</div>
        <div class="cv-rod"><span>${c.fecha ? 'Fecha dia ' + c.fecha : ''}</span><span>${c.vence ? 'Vence dia ' + c.vence : ''}</span></div></div>` : '';
    return `<article class="meta-card">${cartao}
      <div class="meta-top"><div style="display:flex;gap:12px;align-items:center">${c.tipo === 'credito' ? '' : selo(c, 38)}<div><b>${esc(c.nome)}</b>
        <div class="dica-campo">${c.tipo === 'credito' ? (c.fecha ? `Fecha dia ${c.fecha}` : 'Crédito') + (c.vence ? ` · vence dia ${c.vence}` : '') : { conta:'Conta', pix:'Pix', dinheiro:'Dinheiro' }[c.tipo]}${dono ? ' · gastos de ' + esc(dono) : ''}</div></div></div>
        <div class="fim"><span class="valor" style="font-size:18px">${BRL(tot)}</span><small class="muted" style="font-size:12px">${l.length} ${l.length === 1 ? 'lançamento' : 'lançamentos'} · ${totalMes ? Math.round(tot / totalMes * 100) : 0}%</small></div></div>
      ${Object.keys(porP).length > 1 ? `<div class="dica-campo">${Object.entries(porP).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${esc(n)} ${BRL(v)}`).join(' · ')}</div>` : ''}
      <div class="linha-acoes"><button type="button" class="btn fino" data-a="verConta" data-v="${c.id}">Ver lançamentos</button>
        <button type="button" class="btn fino" data-a="editarConta" data-v="${c.id}">Editar</button></div>
    </article>`; }).join('')}
  <div class="sec"><div class="sec-t"><h2>Receitas que se repetem</h2><button type="button" class="link" data-a="editarFixa" data-v="">Nova</button></div>
    <div class="grupo">${D.fixas.length ? D.fixas.map(f => { const prox = proximaData(f, mkAdd(mesHoje(), 1));
      return `<button type="button" class="cel" data-a="editarFixa" data-v="${f.id}"><span class="ic ok">${ic('repeat')}</span>
      <span class="meio"><b>${esc(f.nome)}</b><small>${f.regra === 'util' ? f.n + 'º dia útil' : f.regra === 'ultimo' ? 'último dia útil' : 'todo dia ' + f.dia} · ${esc(conta(f.conta_id).nome)} · próximo ${dBR(prox)}</small></span>
      ${f.valor_esperado ? `<span class="valor">${BRL(f.valor_esperado)}</span>` : ''}</button>`; }).join('')
      : vazio('Cadastre o salário aqui. Quando os bancos estiverem ligados, o app reconhece sozinho quando cair.', 'repeat')}</div></div>`;
};

/* ---------------------------------------------------------------- lembretes, previsão */
VIEWS.lembretes = () => {
  const l = proximosLembretes(), pagos = D.lembretes.filter(x => x.pago_em).slice(-5);
  return `
  <div class="cab"><div><h1>Lembretes</h1><p>Contas, cobranças, faturas e metas</p></div>
    <button type="button" class="btn fino pri" data-a="lancar" data-v="conta">${ic('plus','sm')}Conta a pagar</button></div>
  <div class="grupo">${l.length ? l.map(linhaLembrete).join('') : vazio('Nada por aqui. Cadastre suas contas a pagar.', 'clock')}</div>
  ${pagos.length ? `<div class="sec"><div class="sec-t"><h2>Pagas</h2></div><div class="grupo">${pagos.map(x => `<button type="button" class="cel" data-a="lembrete" data-v="${x.id}"><span class="ic ok">${ic('check')}</span><span class="meio"><b>${esc(x.nome)}</b><small>vencia ${dBR(x.vence)}</small></span>${x.valor ? `<span class="valor">${BRL(x.valor)}</span>` : ''}</button>`).join('')}</div></div>` : ''}
  <p class="dica-campo" style="margin-top:10px">Esses avisos também chegam no celular: Ajustes → Notificações.</p>`;
};
VIEWS.previsao = () => {
  const ab = mesAberto(), meses = Array.from({ length:12 }, (_, i) => mkAdd(ab, i + 1));
  const linhas = meses.map(m => { const s = stats(m); const fixasMes = soma(s.g.filter(t => ehMeu(t) && t.fixa));
    const parc = soma(s.g.filter(t => ehMeu(t) && t.parcela_de > 1));
    const metas = D.metas.filter(x => x.obrigatoria && !x.concluida_em && (!x.ate || x.ate >= m)).reduce((a, x) => a + mensalMeta(x), 0);
    return { m, comp:s.meus + metas, parc, fixasMes, metas, rec:s.recPropria, terc:s.terc }; });
  const max = Math.max(1, ...linhas.map(l => Math.max(l.comp, l.rec)));
  const total = linhas.reduce((a, l) => a + l.comp, 0);
  return `
  <div class="cab"><div><h1>Previsão</h1><p>O que já está comprometido nos próximos 12 meses</p></div></div>
  <section class="hero"><div class="rot">Comprometido nos próximos 12 meses</div><div class="big" style="margin-bottom:0">${BRL(total)}</div></section>
  <div class="sec"><div class="grupo">${linhas.map(l => `<button type="button" class="cel" data-a="irMes" data-v="${l.m}"><span class="meio rank"><span class="t">${mesLabel(l.m)}</span>
    <small>${l.parc ? 'parcelas ' + BRL(l.parc) : 'sem parcelas'}${l.metas ? ' · metas ' + BRL(l.metas) : ''}${l.rec ? ' · receitas ' + BRL(l.rec) : ''}</small>
    <span class="bt"><i style="width:${(l.comp / max * 100).toFixed(1)}%"></i></span></span>
    <span class="fim"><span class="valor">${BRL(l.comp)}</span>${l.terc ? `<small class="muted" style="font-size:12px">+ ${BRL(l.terc)} de outros</small>` : ''}</span></button>`).join('')}</div></div>
  <p class="dica-campo" style="margin-top:10px">Conta as parcelas e os lançamentos já feitos para esses meses e as metas obrigatórias. Toque num mês para ver no Início.</p>`;
};

/* ---------------------------------------------------------------- ajustes e cadastros */
VIEWS.ajustes = () => `
  <div class="cab"><div><h1>Ajustes</h1></div></div>
  <div class="sec" style="margin-top:4px"><div class="sec-t"><h2>Cadastros</h2></div>
    <div class="grupo">
      <button type="button" class="cel" data-a="cadastros" data-v="pessoas"><span class="ic">${ic('users')}</span><span class="meio"><b>Pessoas</b><small>${D.pessoas.filter(p => p.ativo !== false).length} pessoas · WhatsApp e quem reembolsa</small></span>${ic('right')}</button>
      <button type="button" class="cel" data-a="cadastros" data-v="cats"><span class="ic">${ic('bag')}</span><span class="meio"><b>Categorias</b><small>${ativos(D.cats).length} categorias</small></span>${ic('right')}</button>
      <button type="button" class="cel" data-a="ir" data-v="contas"><span class="ic">${ic('card')}</span><span class="meio"><b>Cartões e contas</b><small>${ativos(D.contas).length} cadastrados · fechamento, vencimento e dono</small></span>${ic('right')}</button>
    </div></div>
  <div class="sec"><div class="sec-t"><h2>Bancos</h2></div>
    <div class="grupo"><button type="button" class="cel" data-a="bancos"><span class="ic">${ic('bank')}</span><span class="meio"><b>Lançamentos automáticos dos bancos</b><small>${D.contas.some(c => c.pluggy_account_id) ? D.contas.filter(c => c.pluggy_account_id).length + ' contas ligadas pelo Meu Pluggy' : 'Ligar as contas pelo Meu Pluggy'}</small></span>${ic('right')}</button></div></div>
  <div class="sec"><div class="sec-t"><h2>Avisos</h2></div>
    <div class="grupo"><button type="button" class="cel" data-a="notif"><span class="ic">${ic('clock')}</span><span class="meio"><b>Notificações no celular</b><small>Contas, faturas, cobranças, dia combinado e metas</small></span>${ic('right')}</button></div></div>
  <div class="sec"><div class="sec-t"><h2>Cobranças</h2></div>
    <div class="grupo"><button type="button" class="cel" data-a="whats"><span class="ic ${waLigado() ? 'ok' : ''}">${ic('msg')}</span><span class="meio"><b>WhatsApp automático</b><small>${waLigado() ? 'Conectado' + (D.wa.numero ? ' · ' + esc(D.wa.numero) : '') : 'Desconectado · toque para conectar'} · ${D.pessoas.filter(p => p.cobrar_auto && p.ativo !== false).length} com cobrança automática</small></span>${ic('right')}</button></div></div>
  <div class="sec"><div class="sec-t"><h2>Mês e meta</h2></div>
    <div class="grupo">
      <div class="cel"><span class="ic">${ic('calendar')}</span><span class="meio"><b>Mês aberto: ${mesLabel(mesAberto())}</b><small>Feche no Início quando a conta do mês acabar</small></span></div>
      <button type="button" class="cel" data-a="metaGastos"><span class="ic">${ic('target')}</span><span class="meio"><b>Meta de gastos do mês</b><small>${D.cfg.meta_gastos > 0 ? BRL(D.cfg.meta_gastos) + ' · o disponível conta a partir dela' : 'Desligada · o disponível conta a partir das receitas'}</small></span>${ic('right')}</button>
      <button type="button" class="cel" data-a="meuNome"><span class="ic">${ic('user')}</span><span class="meio"><b>Seu nome</b><small>${esc(D.cfg.nome || 'Não informado')}</small></span>${ic('right')}</button>
    </div></div>
  <div class="sec"><div class="sec-t"><h2>Aparência</h2></div>
    <div class="seg">${[['auto','Do aparelho','phone'],['claro','Claro','sun'],['escuro','Escuro','moon']].map(([v, t, i]) => `<button type="button" data-a="tema" data-v="${v}" class="${(D.cfg.tema || 'auto') === v ? 'on' : ''}">${ic(i,'sm')}${t}</button>`).join('')}</div></div>
  <div class="sec"><div class="sec-t"><h2>Dados</h2></div>
    <div class="grupo">
      <button type="button" class="cel" data-a="instalar"><span class="ic">${ic('phone')}</span><span class="meio"><b>Instalar na tela de início</b><small>Abre como aplicativo, sem a barra do navegador</small></span>${ic('right')}</button>
      <button type="button" class="cel" data-a="backupCsv"><span class="ic">${ic('download')}</span><span class="meio"><b>Planilha de todos os lançamentos</b><small>Arquivo CSV, abre no Excel</small></span>${ic('right')}</button>
      <button type="button" class="cel" data-a="backupJson"><span class="ic">${ic('download')}</span><span class="meio"><b>Backup completo</b><small>Arquivo de dados com tudo</small></span>${ic('right')}</button>
      ${D.cfg.zerado_em ? '' : `<button type="button" class="cel" data-a="importarFatura"><span class="ic">${ic('refresh')}</span><span class="meio"><b>Trazer novidades do FATURA</b><small>${D.cfg.importado_fatura_em ? 'Última vez em ' + new Date(D.cfg.importado_fatura_em).toLocaleString('pt-BR', { dateStyle:'short', timeStyle:'short' }) + ' · ' : ''}só traz o que ainda não veio</small></span>${ic('right')}</button>`}
      <button type="button" class="cel" data-a="sair"><span class="ic">${ic('x')}</span><span class="meio"><b>Sair</b><small>${esc(USUARIO.email)}</small></span></button>
    </div></div>
  <p class="dica-campo" style="margin-top:12px">GCA Finance · ${VERSAO}</p>`;

VIEWS.cadastros = () => {
  const qual = U.cad || 'pessoas';
  if (qual === 'pessoas') return `
    <div class="cab"><div><h1>Pessoas</h1><p>Quem usa seus cartões e quem te deve</p></div><button type="button" class="btn fino pri" data-a="editarPessoa" data-v="">${ic('plus','sm')}Nova</button></div>
    <div class="grupo">${D.pessoas.filter(p => p.ativo !== false).map(p => `<button type="button" class="cel" data-a="editarPessoa" data-v="${p.id}"><span class="ic">${ic(p.eu ? 'user' : 'users')}</span>
      <span class="meio"><b>${esc(p.nome)}${p.eu ? ' (você)' : ''}</b><small>${p.eu ? 'Seus gastos' : p.reembolsa === false ? 'Gasto conta como seu' : 'Te reembolsa'}${p.telefone ? ' · WhatsApp ' + esc(p.telefone) : ''}</small></span>${ic('right')}</button>`).join('')}</div>
    <div class="acoes"><button type="button" class="btn fino" data-a="ir" data-v="ajustes">${ic('left','sm')}Voltar</button></div>`;
  return `
    <div class="cab"><div><h1>Categorias</h1><p>Para organizar os gastos</p></div><button type="button" class="btn fino pri" data-a="editarCat" data-v="">${ic('plus','sm')}Nova</button></div>
    <div class="grupo">${ativos(D.cats).map(c => `<button type="button" class="cel" data-a="editarCat" data-v="${c.id}"><span class="ic">${ic(c.icone || 'bag')}</span><span class="meio"><b>${esc(c.nome)}</b><small>${D.tx.filter(t => t.categoria_id === c.id).length} lançamentos</small></span>${ic('right')}</button>`).join('')}</div>
    <div class="acoes"><button type="button" class="btn fino" data-a="ir" data-v="ajustes">${ic('left','sm')}Voltar</button></div>`;
};

/* ================================================================ folhas */
function abrirFolha(html) {
  // Mesma janela sendo redesenhada (tocou numa opção): mantém a posição da rolagem.
  const f = $('#folha'), tit = (html.match(/<h2>([\s\S]*?)<\/h2>/) || [])[1] || '';
  const mesma = !$('#ov').hidden && f.dataset.t === tit && f.innerHTML !== '';
  const rol = mesma ? f.scrollTop : 0, lados = mesma ? [...f.querySelectorAll('.chips')].map(e => e.scrollLeft) : [];
  f.innerHTML = `<div class="alca"></div>` + html; f.dataset.t = tit; $('#ov').hidden = false;
  f.scrollTop = rol; if (mesma) f.querySelectorAll('.chips').forEach((e, i) => { if (lados[i]) e.scrollLeft = lados[i]; });
}
function fecharFolha() { $('#ov').hidden = true; $('#folha').innerHTML = ''; $('#folha').dataset.t = ''; L = null; }
function blocoCobrancas() {
  const pend = (D.cobs || []).filter(c => c.status === 'aguardando' || c.status === 'erro');
  const presas = (D.cobs || []).filter(c => c.status === 'aprovada').length;
  if (!pend.length && !(presas && !waLigado())) return '';
  return `<div class="sec"><div class="sec-t"><h2>Cobranças pelo WhatsApp</h2></div>
    ${presas && !waLigado() ? `<div class="faixa-mes">${ic('msg','sm')}<span>${presas} ${presas === 1 ? 'cobrança aprovada está' : 'cobranças aprovadas estão'} esperando o WhatsApp conectar.</span><button type="button" class="link" data-a="whats">Conectar</button></div>` : ''}
    ${pend.length ? `<div class="grupo">${pend.map(c => `<button type="button" class="cel" data-a="aprovarCob" data-v="${c.id}"><span class="ic">${ic('msg')}</span>
      <span class="meio"><b>${esc(pessoa(c.pessoa_id).nome)}</b><small class="wrap">${c.status === 'erro' ? 'Não foi: ' + esc(c.erro || 'erro') : `${cap(mesNome(c.mes))} · ${pessoa(c.pessoa_id).cobrar_aprovado ? 'aprovar' : '1º mês: veja e aprove'}`}</small></span>
      <span class="fim"><span class="valor">${BRL(c.valor)}</span><small class="muted" style="font-size:12px">${c.status === 'erro' ? 'tentar de novo' : 'ver e aprovar'}</small></span></button>`).join('')}</div>` : ''}</div>`;
}
function faturasMes(k) {
  return ativos(D.contas).filter(c => c.tipo === 'credito').map(c => {
    const l = D.tx.filter(t => t.tipo === 'saida' && t.conta_id === c.id && t.mes === k);
    const meu = soma(l.filter(t => !t.pessoa_id || pessoa(t.pessoa_id).eu));
    return { c, l, tot:soma(l), meu, outros:r2(soma(l) - meu) };
  });
}
function blocoFaturas(k) {
  const fs = faturasMes(k); if (!fs.length) return '';
  const total = soma(fs.map(f => ({ valor:f.tot })));
  return `<div class="sec"><div class="sec-t"><h2>Faturas de ${mesNome(k)}</h2><button type="button" class="link" data-a="ir" data-v="contas">Cartões</button></div>
    <div class="grupo">${fs.map(f => `<button type="button" class="cel" data-a="verConta" data-v="${f.c.id}">${selo(f.c, 38)}
      <span class="meio"><b>${esc(f.c.nome)}${f.c.final ? ` <small style="display:inline;font-weight:500">•••• ${esc(f.c.final)}</small>` : ''}</b>
      <small>${f.c.vence ? 'Vence dia ' + f.c.vence : f.c.fecha ? 'Fecha dia ' + f.c.fecha : 'Crédito'}${f.outros > 0.004 && f.meu > 0.004 ? ` · sua parte ${BRL(f.meu)}` : f.outros > 0.004 ? ' · de ' + esc([...new Set(f.l.filter(t => t.pessoa_id && !pessoa(t.pessoa_id).eu).map(t => pessoa(t.pessoa_id).nome))].join(', ')) : ''}</small></span>
      <span class="fim"><span class="valor">${BRL(f.tot)}</span><small class="muted" style="font-size:12px">${f.l.length} ${f.l.length === 1 ? 'lançamento' : 'lançamentos'}</small></span></button>`).join('')}
      ${fs.length > 1 ? `<div class="cel"><span class="meio"><b>Total dos cartões</b></span><span class="valor" style="font-size:17px">${BRL(total)}</span></div>` : ''}</div></div>`;
}
const cabFolha = (t, sub) => `<div class="f-cab"><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
  <button type="button" class="ibtn" data-a="fecharFolha" aria-label="Fechar">${ic('x')}</button></div>`;
function confirmar(titulo, texto, rotulo, acao, perigo) {
  abrirFolha(cabFolha(titulo) + `<p class="muted" style="margin-bottom:16px">${texto}</p>
    <div class="acoes"><button type="button" class="btn" data-a="fecharFolha">Cancelar</button>
    <button type="button" class="btn ${perigo ? 'perigo' : 'pri'}" data-a="confirmarOk">${rotulo}</button></div>`);
  CONFIRMA = acao;
}
let CONFIRMA = null;

function folhaMais() {
  const it = [['pessoas','Pessoas e cobranças','users'],['metas','Metas','target'],['contas','Cartões e contas','card'],
              ['lembretes','Lembretes','clock'],['previsao','Previsão','trend'],['ajustes','Ajustes','sliders']];
  abrirFolha(cabFolha('Mais') + `<div class="grupo">${it.map(([v, t, i]) => `<button type="button" class="cel" data-a="ir" data-v="${v}"><span class="ic">${ic(i)}</span><span class="meio"><b>${t}</b></span>${ic('right')}</button>`).join('')}</div>`);
}
function folhaConta() {
  abrirFolha(cabFolha(esc(D.cfg.nome || 'Sua conta'), esc(USUARIO.email)) + `
    <div class="seg" style="margin-bottom:14px">${[['auto','Do aparelho','phone'],['claro','Claro','sun'],['escuro','Escuro','moon']].map(([v, t, i]) => `<button type="button" data-a="tema" data-v="${v}" class="${(D.cfg.tema || 'auto') === v ? 'on' : ''}">${ic(i,'sm')}${t}</button>`).join('')}</div>
    <div class="grupo"><button type="button" class="cel" data-a="ir" data-v="ajustes"><span class="ic">${ic('sliders')}</span><span class="meio"><b>Ajustes</b></span>${ic('right')}</button>
    <button type="button" class="cel" data-a="sair"><span class="ic">${ic('x')}</span><span class="meio"><b>Sair</b></span></button></div>`);
}
function folhaCalc() {
  const s = stats(U.mes);
  abrirFolha(cabFolha('Disponível para gastar', mesLabel(U.mes)) + `<div class="grupo">
    <div class="cel"><span class="meio"><b>${s.meta > 0 ? 'Sua meta de gastos' : 'Receitas do mês'}</b><small class="wrap">${s.meta > 0 ? 'Definida em Ajustes' : `Salário e outras receitas suas (${BRL(s.recebida)} já recebidos). Reembolsos de outras pessoas não entram.`}</small></span><span class="valor v-in">${BRL(s.base)}</span></div>
    <div class="cel"><span class="meio"><b>Seus gastos</b><small class="wrap">Só o que é seu. O que outras pessoas gastaram nos seus cartões fica em A receber.</small></span><span class="valor">− ${BRL(s.meus)}</span></div>
    <div class="cel"><span class="meio"><b>Metas obrigatórias</b><small class="wrap">${D.metas.filter(m => m.obrigatoria && !m.concluida_em).map(m => esc(m.nome)).join(', ') || 'Nenhuma'}</small></span><span class="valor">− ${BRL(s.metas)}</span></div>
    <div class="cel"><span class="meio"><b>Disponível</b></span><span class="valor" style="font-size:18px">${BRL(s.disp)}</span></div></div>
    <p class="dica-campo" style="margin-top:10px">Fora da conta: ${BRL(s.terc)} gastos por outras pessoas nos seus cartões e ${BRL(s.recTerc)} que elas já te pagaram. Empréstimos também não contam como gasto.</p>`);
}

/* ---------------------------------------------------------------- lançar */
const TIPOS_L = [['gasto','Gasto','out'],['receita','Receita','in'],['emprestei','Emprestei','swap'],['receber','A receber','coins'],['conta','Conta a pagar','zap']];
function contaPadrao() { const c = ativos(D.contas).find(c => c.tipo === 'credito') || ativos(D.contas)[0]; return c ? c.id : null; }
function folhaLancar(tipo) {
  if (!ativos(D.contas).length && tipo !== 'conta') {
    abrirFolha(cabFolha('Antes de lançar') + `<p class="muted" style="margin-bottom:16px">Cadastre pelo menos um cartão ou conta (pode ser "Dinheiro"). É por ele que o app sabe onde o gasto passou.</p>
      <div class="acoes"><button type="button" class="btn" data-a="fecharFolha">Agora não</button><button type="button" class="btn pri" data-a="editarConta" data-v="">${ic('plus','sm')}Cadastrar cartão ou conta</button></div>`);
    return;
  }
  const ab = mesAberto();
  L = { modo:'novo', tipo:tipo || 'gasto', valor:'', desc:'', cat:(ativos(D.cats)[0] || {}).id, conta:contaPadrao(), pessoa:eu().id, de:'',
        parc:1, parcModo:'total', data:hoje(), mes:null, fixa:false, rep:12, ate:'', venc:'', mensal:false, deb:false, avisar:'no dia' };
  if (L.tipo === 'emprestei' || L.tipo === 'receber') L.pessoa = (D.pessoas.find(p => !p.eu) || {}).id;
  void ab; pintarLancar();
}
function mesAuto() { const ab = mesAberto(), d = L.data.slice(0,7); return d > mkAdd(ab, 1) ? d : ab; }
const mesEscolhido = () => L.mes || mesAuto();
function campoMes() {
  const ab = mesAberto(), virou = mesHoje() > ab, esc_ = mesEscolhido();
  const ops = [...new Set([ab, mkAdd(ab, 1), L.data.slice(0,7), esc_])].sort();
  return `<div class="fld"><span class="l">${virou ? `O mês virou e ${mesNome(ab)} ainda está aberto. Esse lançamento é de qual mês?` : 'Entra na conta de'}</span>
    <div class="seg">${ops.map(k => `<button type="button" data-a="lmes" data-v="${k}" class="${k === esc_ ? 'on' : ''}">${cap(mesCurto(k))}${k.slice(0,4) !== ab.slice(0,4) ? '/' + k.slice(2,4) : ''}<small style="display:block;font-size:10.5px;font-weight:500">${k < ab ? 'fechado' : k === ab ? 'aberto' : 'próximo'}</small></button>`).join('')}</div></div>`;
}
function pintarLancar() {
  const t = L.tipo;
  const chipsContas = (sel, a, filtro) => `<div class="chips">${ativos(D.contas).filter(c => !filtro || filtro(c)).map(c => `<button type="button" class="chip ${sel === c.id ? 'on' : ''}" data-a="${a}" data-v="${c.id}">${selo(c)}${esc(c.nome)}</button>`).join('')}</div>`;
  const chipsPessoas = (sel, a, semEu) => `<div class="chips">${D.pessoas.filter(p => p.ativo !== false && (!semEu || !p.eu)).map(p => `<button type="button" class="chip ${sel === p.id ? 'on' : ''}" data-a="${a}" data-v="${p.id}">${esc(p.eu ? 'Você' : p.nome)}</button>`).join('')}</div>`;
  const campoValor = rot => `<div class="fld"><label for="lValor">${rot}</label><input id="lValor" class="txt valor-in" inputmode="decimal" placeholder="0,00" autocomplete="off" data-l="valor" value="${esc(L.valor)}"></div>`;
  const campoData = (rot, campo) => `<div class="fld"><label for="lData_${campo}">${rot}</label><input id="lData_${campo}" type="date" class="txt" data-l="${campo}" value="${L[campo] || ''}"></div>`;
  let corpo = '';
  if (t === 'gasto') {
    const dono = conta(L.conta).dono_pessoa_id;
    corpo = campoValor(L.parc > 1 ? (L.parcModo === 'total' ? 'Valor total' : 'Valor de cada parcela') : 'Valor') + `
    <div class="fld"><label for="lDesc">Descrição</label><input id="lDesc" class="txt" placeholder="Ex.: mercado, farmácia, uber" data-l="desc" value="${esc(L.desc)}" autocomplete="off"></div>
    <div class="fld"><span class="l">Categoria</span><div class="chips">${ativos(D.cats).map(c => `<button type="button" class="chip ${L.cat === c.id ? 'on' : ''}" data-a="lcat" data-v="${c.id}">${ic(c.icone || 'bag')}${esc(c.nome)}</button>`).join('')}</div></div>
    <div class="fld"><span class="l">Pago com</span>${chipsContas(L.conta, 'lconta')}</div>
    <div class="fld"><span class="l">De quem é</span>${chipsPessoas(L.pessoa, 'lpessoa')}
      ${dono && !pessoa(dono).eu && L.pessoa === dono ? `<span class="dica-campo">Esse cartão é de ${esc(pessoa(dono).nome)}, então já escolhi.</span>` : ''}</div>
    <div class="fld"><span class="l">Parcelas</span><div class="chips">${[1,2,3,4,5,6,10,12].map(n => `<button type="button" class="chip ${L.parc === n ? 'on' : ''}" data-a="lparc" data-v="${n}">${n}x</button>`).join('')}
      <input class="mini-in" style="width:90px" inputmode="numeric" placeholder="outro" aria-label="Outro número de parcelas" data-l="parcLivre" value="${[1,2,3,4,5,6,10,12].includes(L.parc) ? '' : L.parc}"></div></div>
    ${L.parc > 1 ? `<div class="seg" style="margin-bottom:12px"><button type="button" data-a="lparcModo" data-v="total" class="${L.parcModo === 'total' ? 'on' : ''}">Valor é o total</button>
      <button type="button" data-a="lparcModo" data-v="parcela" class="${L.parcModo === 'parcela' ? 'on' : ''}">Valor é de cada parcela</button></div>` : ''}
    <div class="previa" id="lPrev" ${L.parc > 1 ? '' : 'hidden'}></div>
    ${campoData('Data', 'data')}${campoMes()}`;
  } else if (t === 'receita') {
    corpo = campoValor('Valor') + `
    <div class="fld"><label for="lDesc">Descrição</label><input id="lDesc" class="txt" placeholder="Ex.: salário, freela, reembolso" data-l="desc" value="${esc(L.desc)}" autocomplete="off"></div>
    <div class="fld"><span class="l">Entrou em</span>${chipsContas(L.conta, 'lconta')}</div>
    <div class="fld"><span class="l">De quem veio</span><div class="chips"><button type="button" class="chip ${!L.de ? 'on' : ''}" data-a="lde" data-v="">${ic('wallet')}Receita minha</button>
      ${D.pessoas.filter(p => !p.eu && p.reembolsa !== false && p.ativo !== false).map(p => `<button type="button" class="chip ${L.de === p.id ? 'on' : ''}" data-a="lde" data-v="${p.id}">${esc(p.nome)}</button>`).join('')}</div>
      <span class="dica-campo">Reembolso de alguém abate o que a pessoa te deve. Receita sua soma no disponível.</span></div>
    ${tog(L.fixa, 'lfixa', '', 'Fixa (todo mês)', 'Lança a mesma receita nos próximos meses')}
    ${L.fixa ? `<div class="fld" style="margin-top:10px"><label for="lRep">Repetir por quantos meses</label><input id="lRep" class="txt" inputmode="numeric" data-l="rep" value="${L.rep}"></div>` : ''}
    <div style="margin-top:12px">${campoData('Data', 'data')}</div>${campoMes()}`;
  } else if (t === 'emprestei' || t === 'receber') {
    const emp = t === 'emprestei';
    corpo = `<div class="fld"><span class="l">${emp ? 'Para quem' : 'De quem'}</span>${chipsPessoas(L.pessoa, 'lpessoa', true)}</div>` + campoValor('Valor') + `
    <div class="fld"><label for="lDesc">${emp ? 'Motivo (opcional)' : 'Do que é'}</label><input id="lDesc" class="txt" placeholder="${emp ? 'Ex.: ajudar no aluguel' : 'Ex.: venda da bicicleta'}" data-l="desc" value="${esc(L.desc)}"></div>
    ${emp ? `<div class="fld"><span class="l">Saiu de</span>${chipsContas(L.conta, 'lconta', c => c.tipo !== 'credito')}</div>` : ''}
    ${campoData(emp ? 'Combinado de devolver até' : 'Espera receber até', 'ate')}
    <p class="dica-campo">Aparece em Pessoas e nos lembretes. Quando receber, toque em "Recebi" (pode ser só uma parte).${emp ? ' Empréstimo não conta como gasto seu.' : ''}</p>`;
  } else {
    corpo = `<div class="fld"><label for="lDesc">Conta</label><input id="lDesc" class="txt" placeholder="Ex.: luz, água, internet, boleto" data-l="desc" value="${esc(L.desc)}"></div>` + campoValor('Valor (opcional)') + `
    ${campoData('Vencimento', 'venc')}
    ${tog(L.mensal, 'lmensal', '', 'Repete todo mês', 'Quando marcar como paga, já cria a do mês seguinte')}
    ${tog(L.deb, 'ldeb', '', 'É débito automático', 'Quando o banco estiver ligado, marco como paga sozinho')}`;
  }
  abrirFolha(cabFolha('Lançar') + `
    <div class="chips rola" style="margin-bottom:16px">${TIPOS_L.map(([v, n, i]) => `<button type="button" class="chip ${t === v ? 'on' : ''}" data-a="ltipo" data-v="${v}">${ic(i)}${n}</button>`).join('')}</div>
    ${corpo}
    <div class="acoes"><button type="button" class="btn" data-a="fecharFolha">Cancelar</button><button type="button" class="btn pri" data-a="salvarL">Salvar</button></div>`);
  previaParcela();
}
function previaParcela() {
  const el = $('#lPrev'); if (!el || !L) return;
  const v = lerValor(L.valor);
  if (L.parc < 2) { el.hidden = true; return; }
  el.hidden = false;
  if (!v) { el.textContent = 'Digite o valor para ver as parcelas.'; return; }
  const cada = L.parcModo === 'total' ? v / L.parc : v, tot = L.parcModo === 'total' ? v : v * L.parc;
  el.innerHTML = `<b>${L.parc}x de ${BRL(cada)}</b> · total ${BRL(tot)} · última em ${mesLabel(mkAdd(mesEscolhido(), L.parc - 1)).toLowerCase()}`;
}
async function salvarLancamento() {
  const v = r2(lerValor(L.valor)), desc = (L.desc || '').trim();
  const t = L.tipo;
  if (t !== 'conta' && !(v > 0)) { toast('Digite o valor.'); $('#lValor') && $('#lValor').focus(); return; }
  if (t === 'conta' && (!desc || !L.venc)) { toast('Diga qual é a conta e o vencimento.'); return; }
  if ((t === 'emprestei' || t === 'receber') && !L.pessoa) { toast('Escolha a pessoa.'); return; }
  await tentar(async () => {
    const comp = mesEscolhido(), dia = L.data.slice(8);
    if (t === 'gasto') {
      const n = Math.max(1, Math.min(120, L.parc)), cada = n > 1 ? (L.parcModo === 'total' ? r2(v / n) : v) : v, g = n > 1 ? uuid() : null;
      const cat = categoria(L.cat).nome, linhas = [];
      for (let i = 0; i < n; i++) { const m = mkAdd(comp, i);
        let val = cada; if (n > 1 && L.parcModo === 'total' && i === n - 1) val = r2(v - cada * (n - 1));
        linhas.push({ tipo:'saida', data:i === 0 ? L.data : diaNoMes(m, dia), mes:m, descricao:(desc || cat) + (n > 1 ? ` (${i + 1}/${n})` : ''),
          valor:val, conta_id:L.conta, categoria_id:L.cat, pessoa_id:L.pessoa, status:'PENDENTE', parcela_n:n > 1 ? i + 1 : null, parcela_de:n > 1 ? n : null, grupo:g, origem:'manual' }); }
      const novos = await gravar('gf_lancamentos', linhas); numerar(novos, ['valor']); D.tx.push(...novos);
      toast(n > 1 ? `${n} parcelas de ${BRL(cada)} a partir de ${mesNome(comp)}.` : `Salvo em ${mesNome(comp)}.`);
    } else if (t === 'receita') {
      const rep = L.fixa ? Math.max(1, Math.min(36, parseInt(L.rep, 10) || 12)) : 1, linhas = [];
      for (let i = 0; i < rep; i++) { const m = mkAdd(comp, i);
        linhas.push({ tipo:'entrada', data:i === 0 ? L.data : diaNoMes(m, dia), mes:m, descricao:desc || (L.de ? 'Reembolso ' + pessoa(L.de).nome : 'Receita'),
          valor:v, conta_id:L.conta, pessoa_id:eu().id, de_pessoa_id:L.de || null, status:L.fixa && i > 0 ? 'PENDENTE' : 'PAGO', fixa:L.fixa, origem:'manual' }); }
      const novos = await gravar('gf_lancamentos', linhas); numerar(novos, ['valor']); D.tx.push(...novos);
      toast(rep > 1 ? `Receita fixa lançada por ${rep} meses a partir de ${mesNome(comp)}.` : L.de ? `Abatido do que ${pessoa(L.de).nome} te deve.` : `Receita salva em ${mesNome(comp)}.`);
    } else if (t === 'emprestei' || t === 'receber') {
      const emp = t === 'emprestei';
      const [r] = await gravar('gf_receber', [{ tipo:emp ? 'emprestimo' : 'intencao', pessoa_id:L.pessoa, valor:v, desde:hoje(), ate:L.ate || null, motivo:desc || null }]);
      numerar([r], ['valor','pago']); D.receber.push(r);
      if (emp) { const novos = await gravar('gf_lancamentos', [{ tipo:'saida', emprestimo:true, data:hoje(), mes:mesAberto(), descricao:'Empréstimo para ' + pessoa(L.pessoa).nome + (desc ? ' · ' + desc : ''),
        valor:v, conta_id:L.conta, pessoa_id:L.pessoa, status:'PAGO', origem:'manual' }]); numerar(novos, ['valor']); D.tx.push(...novos); }
      toast(emp ? 'Empréstimo salvo. Fica em Pessoas até você receber.' : 'Salvo em Pessoas → a receber.');
    } else {
      const [l] = await gravar('gf_lembretes', [{ nome:desc, valor:v || null, vence:L.venc, repete_mensal:L.mensal, debito_auto:L.deb }]);
      numerar([l], ['valor']); D.lembretes.push(l); toast('Conta salva nos lembretes.');
    }
    fecharFolha(); render();
  });
}

/* ---------------------------------------------------------------- detalhe e edição do lançamento */
function folhaTx(id) {
  const t = D.tx.find(x => x.id === id); if (!t) return;
  const g = grupoDe(t), multi = g.length > 1, c = conta(t.conta_id), cat = categoria(t.categoria_id);
  abrirFolha(cabFolha(esc(t.descricao.replace(/\s*\(\d+\/\d+\)$/, '') || cat.nome), `${diaSem(t.data)}, ${dLabel(t.data)} · ${esc(c.nome)}`) + `
    <div class="big ${t.tipo === 'entrada' ? 'v-in' : ''}" style="margin-top:0">${t.tipo === 'entrada' ? '+ ' : ''}${BRL(t.valor)}</div>
    <div class="grupo" style="margin-bottom:14px">
      ${t.tipo === 'saida' && !t.emprestimo ? `<div class="cel"><span class="ic">${ic(cat.icone || 'bag')}</span><span class="meio"><b>${esc(cat.nome)}</b><small>Categoria</small></span></div>
      <div class="cel"><span class="ic">${ic('user')}</span><span class="meio"><b>${esc(nomePessoa(t.pessoa_id))}</b><small>De quem é</small></span></div>` : ''}
      ${t.de_pessoa_id ? `<div class="cel"><span class="ic">${ic('user')}</span><span class="meio"><b>${esc(pessoa(t.de_pessoa_id).nome)}</b><small>Reembolso: abate o que a pessoa deve</small></span></div>` : ''}
      ${multi ? `<div class="cel"><span class="ic">${ic('calendar')}</span><span class="meio"><b>Parcela ${t.parcela_n} de ${t.parcela_de}</b><small>Total ${BRL(soma(g))} · de ${mesCurto(g[0].mes)}/${g[0].mes.slice(2,4)} a ${mesCurto(g[g.length - 1].mes)}/${g[g.length - 1].mes.slice(2,4)}</small></span></div>` : ''}
      <div class="cel"><span class="ic">${ic('calendar')}</span><span class="meio"><b>${mesLabel(t.mes)}</b><small>Mês da conta</small></span></div>
      <div class="cel"><span class="ic ${t.status === 'PAGO' ? 'ok' : 'warn'}">${ic(t.status === 'PAGO' ? 'check' : 'clock')}</span><span class="meio"><b>${t.status === 'PAGO' ? (t.tipo === 'entrada' ? 'Recebido' : 'Pago') : (t.tipo === 'entrada' ? 'A receber' : 'A pagar')}</b><small>${t.origem === 'importado' ? 'Veio do FATURA' : t.origem === 'banco' ? 'Veio do banco' : 'Lançado à mão'}</small></span></div>
    </div>
    ${t.origem === 'banco' || t.pluggy_tx_id ? `<div class="grupo" style="margin-bottom:14px"><div class="cel"><span class="ic">${ic('link')}</span><span class="meio"><b>${t.origem === 'banco' ? 'Veio do banco' : 'Conferido com o banco'}</b><small class="wrap">${esc(t.bruto || '')}</small></span></div>
      ${t.revisar ? `<button type="button" class="cel" data-a="revisado" data-v="${t.id}"><span class="ic ok">${ic('check')}</span><span class="meio"><b>Está certo</b><small>Tira da lista "Para revisar"</small></span></button>` : ''}</div>` : ''}
    <div class="grupo">
      <button type="button" class="cel" data-a="editarTx" data-v="${t.id}"><span class="ic">${ic('edit')}</span><span class="meio"><b>Editar</b>${multi ? '<small>Dá para aplicar em todas as parcelas</small>' : ''}</span>${ic('right')}</button>
      <button type="button" class="cel" data-a="pagoTx" data-v="${t.id}"><span class="ic">${ic('check')}</span><span class="meio"><b>Marcar como ${t.status === 'PAGO' ? (t.tipo === 'entrada' ? 'a receber' : 'a pagar') : (t.tipo === 'entrada' ? 'recebido' : 'pago')}</b></span></button>
      <button type="button" class="cel" data-a="excluirTx" data-v="${t.id}"><span class="ic">${ic('trash')}</span><span class="meio"><b class="v-bad">Excluir ${multi ? 'só esta parcela' : ''}</b></span></button>
      ${multi ? `<button type="button" class="cel" data-a="excluirGrupo" data-v="${t.id}"><span class="ic">${ic('trash')}</span><span class="meio"><b class="v-bad">Excluir as ${g.length} parcelas · ${BRL(soma(g))}</b></span></button>` : ''}
    </div>`);
}
function folhaEditarTx(id) {
  const t = D.tx.find(x => x.id === id); if (!t) return;
  const g = grupoDe(t), multi = g.length > 1;
  L = { modo:'editar', id, todas:multi, desc:multi ? t.descricao.replace(/\s*\(\d+\/\d+\)$/, '') : t.descricao, valor:fmtValorIn(t.valor), conta:t.conta_id,
        pessoa:t.pessoa_id, cat:t.categoria_id, de:t.de_pessoa_id || '', data:t.data, mes:t.mes };
  pintarEditarTx();
}
function pintarEditarTx() {
  const t = D.tx.find(x => x.id === L.id); if (!t) return;
  const g = grupoDe(t), multi = g.length > 1, ent = t.tipo === 'entrada';
  abrirFolha(cabFolha('Editar lançamento') + `
    ${multi ? `<div class="seg" style="margin-bottom:16px"><button type="button" data-a="eTodas" data-v="1" class="${L.todas ? 'on' : ''}">Todas as ${g.length} parcelas</button>
      <button type="button" data-a="eTodas" data-v="0" class="${!L.todas ? 'on' : ''}">Só esta (${t.parcela_n}/${t.parcela_de})</button></div>` : ''}
    <div class="fld"><label for="eDesc">Descrição</label><input id="eDesc" class="txt" data-l="desc" value="${esc(L.desc)}"></div>
    <div class="fld"><label for="eValor">Valor${multi && L.todas ? ' de cada parcela' : ''}</label><input id="eValor" class="txt" inputmode="decimal" data-l="valor" value="${esc(L.valor)}"></div>
    <div class="fld"><span class="l">${ent ? 'Entrou em' : 'Pago com'}</span><div class="chips">${ativos(D.contas).map(c => `<button type="button" class="chip ${L.conta === c.id ? 'on' : ''}" data-a="econta" data-v="${c.id}">${selo(c)}${esc(c.nome)}</button>`).join('')}</div></div>
    ${ent ? `<div class="fld"><span class="l">De quem veio</span><div class="chips"><button type="button" class="chip ${!L.de ? 'on' : ''}" data-a="ede" data-v="">Receita minha</button>
      ${D.pessoas.filter(p => !p.eu && p.ativo !== false).map(p => `<button type="button" class="chip ${L.de === p.id ? 'on' : ''}" data-a="ede" data-v="${p.id}">${esc(p.nome)}</button>`).join('')}</div></div>`
    : t.emprestimo ? '' : `<div class="fld"><span class="l">De quem é</span><div class="chips">${D.pessoas.filter(p => p.ativo !== false).map(p => `<button type="button" class="chip ${L.pessoa === p.id ? 'on' : ''}" data-a="epessoa" data-v="${p.id}">${esc(p.eu ? 'Você' : p.nome)}</button>`).join('')}</div></div>
      <div class="fld"><span class="l">Categoria</span><div class="chips">${ativos(D.cats).map(c => `<button type="button" class="chip ${L.cat === c.id ? 'on' : ''}" data-a="ecat" data-v="${c.id}">${ic(c.icone || 'bag')}${esc(c.nome)}</button>`).join('')}</div></div>`}
    <div class="fld"><label for="eData">Data${multi && L.todas ? ' desta parcela (as outras acompanham)' : ''}</label><input id="eData" type="date" class="txt" data-l="data" value="${L.data}"></div>
    <div class="fld"><span class="l">Entra na conta de${multi && L.todas ? ' (as outras parcelas acompanham)' : ''}</span>
      <div class="mesbar" style="margin:0"><button type="button" data-a="emes" data-v="-1" aria-label="Mês anterior">${ic('left')}</button><span><b>${mesLabel(L.mes)}</b></span><button type="button" data-a="emes" data-v="1" aria-label="Próximo mês">${ic('right')}</button></div></div>
    <div class="acoes"><button type="button" class="btn" data-a="fecharFolha">Cancelar</button><button type="button" class="btn pri" data-a="salvarEdicao">Salvar</button></div>`);
}
async function salvarEdicao() {
  const t = D.tx.find(x => x.id === L.id); if (!t) return;
  const v = r2(lerValor(L.valor)); if (!(v > 0)) { toast('Digite o valor.'); return; }
  const g = grupoDe(t), alvos = L.todas ? g : [t];
  const desloc = mDiff(t.mes, L.mes), deslocData = L.todas ? mDiff(t.data.slice(0,7), L.data.slice(0,7)) : 0, dia = L.data.slice(8);
  const ent = t.tipo === 'entrada';
  await tentar(async () => {
    const atualizados = [];
    for (const x of alvos) {
      const campos = { valor:v, conta_id:L.conta, revisar:false };
      const d = (L.desc || '').trim();
      if (d) campos.descricao = x.parcela_de > 1 && L.todas ? `${d} (${x.parcela_n}/${x.parcela_de})` : d;
      if (ent) campos.de_pessoa_id = L.de || null; else if (!t.emprestimo) { campos.pessoa_id = L.pessoa; campos.categoria_id = L.cat; }
      campos.mes = mkAdd(x.mes, desloc);
      campos.data = x.id === t.id ? L.data : (L.todas ? diaNoMes(mkAdd(x.data.slice(0,7), deslocData), dia) : x.data);
      const n = await alterar('gf_lancamentos', x.id, campos); numerar([n], ['valor']); atualizados.push(n);
    }
    trocarNaLista(D.tx, atualizados);
    // lançamento do banco: as próximas compras na mesma loja já vêm com essa categoria e pessoa
    let aprendeu = '';
    if (t.loja && !ent && !t.emprestimo && (L.cat !== t.categoria_id || L.pessoa !== t.pessoa_id)) {
      const ja = (D.regras || []).find(r => r.loja.toLowerCase() === t.loja.toLowerCase());
      const campos = { loja:t.loja, categoria_id:L.cat, pessoa_id:L.pessoa };
      const { data:r } = ja ? await sb.from('gf_regras_loja').update(campos).eq('id', ja.id).select().single() : await sb.from('gf_regras_loja').insert(campos).select().single();
      if (r) { D.regras = (D.regras || []).filter(x => x.id !== r.id).concat([r]); aprendeu = ` As próximas de ${t.loja} já vêm assim.`; }
    }
    fecharFolha(); render();
    toast((alvos.length > 1 ? `${alvos.length} parcelas atualizadas.` : 'Lançamento atualizado.') + aprendeu);
  });
}

/* ---------------------------------------------------------------- cobrança */
function mensagemCobranca(pid, k) {
  const p = pessoa(pid), d = deveMes(pid, k);
  const porConta = {}; d.itens.forEach(t => (porConta[t.conta_id] = porConta[t.conta_id] || []).push(t));
  const blocos = Object.entries(porConta).sort((a, b) => soma(b[1]) - soma(a[1])).map(([cid, l]) => { const c = conta(cid);
    return `*${c.nome}* · ${BRL(soma(l))}${c.vence ? ` (vence dia ${c.vence})` : ''}\n` + l.sort((a, b) => a.data.localeCompare(b.data)).map(t => `${dBR(t.data)} · ${t.descricao} · ${BRL(t.valor)}`).join('\n'); }).join('\n\n');
  const parc = d.itens.filter(t => t.parcela_de > 1).length;
  return `Oi, ${p.nome}! Tudo bem?\n\nFechamento de ${mesLabel(k).toLowerCase()}:\n\n*Total no meu cartão: ${BRL(d.gasto)}*${d.recebido ? `\nJá recebi: ${BRL(d.recebido)}\n*Falta: ${BRL(d.falta)}*` : ''}\n${d.itens.length} ${d.itens.length === 1 ? 'compra' : 'compras'}\n\n${blocos}${parc ? `\n\nObs.: ${parc} ${parc === 1 ? 'lançamento é parcela que segue' : 'lançamentos são parcelas que seguem'} nos próximos meses.` : ''}\n\nQualquer dúvida é só chamar. Valeu!`;
}
function folhaCobranca(pid) {
  const p = pessoa(pid), k = U.mes, d = deveMes(pid, k);
  if (!d.itens.length) { toast(`Nada para cobrar de ${p.nome} em ${mesNome(k)}.`); return; }
  L = { modo:'cobranca', pid, tel:p.telefone || '', arq:null };
  gerarRecibo(pid).then(r => { if (L && L.modo === 'cobranca' && L.pid === pid) L.arq = r; }).catch(e => console.error(e));
  abrirFolha(cabFolha(`Cobrar ${esc(p.nome)}`, `${mesLabel(k)} · ${d.itens.length} ${d.itens.length === 1 ? 'compra' : 'compras'}`) + `
    <div class="fld"><label for="cMsg">Mensagem (pode editar)</label><textarea id="cMsg" class="txt" rows="9">${esc(mensagemCobranca(pid, k))}</textarea></div>
    <div class="fld"><label for="cTel">WhatsApp de ${esc(p.nome)}</label><input id="cTel" class="txt" inputmode="tel" placeholder="Ex.: 22999998888" data-l="tel" value="${esc(L.tel)}"></div>
    <div class="acoes" style="margin-top:4px"><button type="button" class="btn pri" style="flex:1" data-a="enviarCobranca" data-v="${pid}">${ic('msg','sm')}Enviar imagem + mensagem</button></div>
    <p class="dica-campo">Abre o compartilhar do celular: escolha o WhatsApp e ${esc(p.nome)}. A mensagem vai junto, como legenda da imagem. Ela também fica copiada: se não aparecer, é só colar.</p>
    <div class="acoes"><button type="button" class="btn fino" data-a="imgCobranca" data-v="${pid}">${ic('download','sm')}Só a imagem</button><button type="button" class="btn fino" data-a="abrirWhats" data-v="${pid}">Só o texto</button><button type="button" class="btn fino" data-a="copiarCobranca">Copiar texto</button></div>`);
}
function gerarRecibo(pid) {
  const p = pessoa(pid), k = U.mes, d = deveMes(pid, k), items = d.itens;
  const porConta = {}; items.forEach(t => (porConta[t.conta_id] = porConta[t.conta_id] || []).push(t));
  const grupos = Object.entries(porConta).sort((a, b) => soma(b[1]) - soma(a[1]));
  const W = 980, PAD = 44, ROW = 40, HEAD = 214, FOOT = 90;
  const H = HEAD + grupos.reduce((a, [, l], i) => a + (i ? 30 : 0) + 26 + l.length * ROW + 22, 0) + FOOT + (d.recebido ? 10 : 0);
  const cv = document.createElement('canvas'); const dpr = 2; cv.width = W * dpr; cv.height = H * dpr;
  const x = cv.getContext('2d'); x.scale(dpr, dpr);
  const F = (w, sz) => `${w} ${sz}px 'DM Sans', Helvetica, Arial, sans-serif`;
  const rr = (a, b, c, e, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, c, e, r); else x.rect(a, b, c, e); x.fill(); };
  const corta = (txt, max) => { let s = txt; while (x.measureText(s).width > max && s.length > 4) s = s.slice(0, -2); return s === txt ? s : s + '…'; };
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#5558ea'; x.fillRect(0, 0, W, 8);
  x.fillStyle = '#5c6377'; x.font = F(700, 14); x.fillText('COMPROVANTE DE GASTOS', PAD, 54);
  x.fillStyle = '#121420'; x.font = F(700, 40); x.fillText(p.nome, PAD, 100);
  x.fillStyle = '#5c6377'; x.font = F(500, 19); x.fillText(`${mesLabel(k)}  ·  ${items.length} ${items.length === 1 ? 'compra' : 'compras'}`, PAD, 130);
  x.textAlign = 'right';
  x.fillStyle = '#5c6377'; x.font = F(700, 14); x.fillText(d.recebido && d.falta > 0 ? 'FALTA PAGAR' : 'TOTAL', W - PAD, 60);
  x.fillStyle = '#121420'; x.font = F(700, 42); x.fillText(BRL(d.recebido ? Math.max(0, d.falta) : d.gasto), W - PAD, 104);
  if (d.recebido) { x.fillStyle = '#5c6377'; x.font = F(500, 15); x.fillText(`total ${BRL(d.gasto)} · já pago ${BRL(d.recebido)}`, W - PAD, 130); }
  x.textAlign = 'left';
  x.strokeStyle = '#e1e4ec'; x.lineWidth = 1; x.beginPath(); x.moveTo(PAD, 164); x.lineTo(W - PAD, 164); x.stroke();
  const C_DESC = PAD + 88, C_CAT = W - PAD - 300, C_VAL = W - PAD;
  x.fillStyle = '#8b91a4'; x.font = F(700, 12);
  x.fillText('DATA', PAD, 192); x.fillText('DESCRIÇÃO', C_DESC, 192); x.fillText('CATEGORIA', C_CAT, 192);
  x.textAlign = 'right'; x.fillText('VALOR', C_VAL, 192); x.textAlign = 'left';
  let y = HEAD;
  grupos.forEach(([cid, l], idx) => {
    const c = conta(cid); l.sort((a, b) => a.data.localeCompare(b.data));
    if (idx) y += 30;
    x.fillStyle = '#eceef4'; rr(PAD - 10, y - 4, W - 2 * PAD + 20, 38, 9);
    x.fillStyle = '#121420'; x.font = F(700, 17); x.fillText(c.nome, PAD + 6, y + 20);
    const lw = x.measureText(c.nome).width;
    x.fillStyle = '#5c6377'; x.font = F(500, 13); x.fillText(`${l.length} ${l.length === 1 ? 'compra' : 'compras'}`, PAD + 18 + lw, y + 20);
    x.textAlign = 'right'; x.fillStyle = '#121420'; x.font = F(700, 17); x.fillText(BRL(soma(l)), W - PAD, y + 20); x.textAlign = 'left';
    y += 26;
    l.forEach((t, i) => { y += ROW;
      if (i % 2 === 0) { x.fillStyle = '#f6f7fb'; rr(PAD - 10, y - 26, W - 2 * PAD + 20, ROW - 4, 6); }
      x.fillStyle = '#5c6377'; x.font = F(500, 15); x.fillText(dBR(t.data), PAD, y);
      x.fillStyle = '#121420'; x.font = F(500, 16); x.fillText(corta(t.descricao || '', C_CAT - C_DESC - 18), C_DESC, y);
      x.fillStyle = '#4447d4'; x.font = F(600, 13); x.fillText(corta(categoria(t.categoria_id).nome, 150), C_CAT, y);
      x.textAlign = 'right'; x.fillStyle = '#121420'; x.font = F(600, 16); x.fillText(BRL(t.valor), C_VAL, y); x.textAlign = 'left'; });
    y += 22; });
  x.strokeStyle = '#e1e4ec'; x.beginPath(); x.moveTo(PAD, y + 6); x.lineTo(W - PAD, y + 6); x.stroke();
  x.fillStyle = '#8b91a4'; x.font = F(500, 14);
  x.fillText('Gerado em ' + new Date().toLocaleDateString('pt-BR'), PAD, y + 40);
  x.textAlign = 'right'; x.fillText('GCA Finance', W - PAD, y + 40); x.textAlign = 'left';
  return new Promise((ok, falha) => cv.toBlob(b => {
    if (!b) { falha(new Error('imagem')); return; }
    const nome = `cobranca-${p.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-')}-${k}.png`;
    ok({ blob:b, nome, file:new File([b], nome, { type:'image/png' }) });
  }, 'image/png'));
}
function salvarTel(pid) {
  const raw = (L.tel || '').replace(/\D/g, ''), p = pessoa(pid);
  if (raw && raw !== (p.telefone || '')) tentar(async () => { const n = await alterar('gf_pessoas', pid, { telefone:raw }); trocarNaLista(D.pessoas, [n]); });
  return raw;
}
// Só a imagem (compartilhar) ou baixar no computador
function reciboImagem(pid) {
  const r = L && L.arq; if (!r) { toast('Preparando a imagem, toque de novo.'); return; }
  if (navigator.canShare && navigator.canShare({ files:[r.file] })) navigator.share({ files:[r.file], title:`Gastos ${pessoa(pid).nome}` }).then(() => toast('Comprovante compartilhado.')).catch(() => {});
  else { baixar(r.nome, r.blob); toast('Imagem baixada. Anexe no WhatsApp.'); }
}
// Imagem + mensagem juntas: compartilhar do celular; no computador baixa a imagem e abre a conversa com o texto
function enviarCobranca(pid) {
  const r = L && L.arq, txt = $('#cMsg') ? $('#cMsg').value : '';
  if (!r) { toast('Preparando a imagem, toque de novo.'); return; }
  salvarTel(pid);
  if (navigator.canShare && navigator.canShare({ files:[r.file], text:txt })) {
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    navigator.share({ files:[r.file], text:txt }).then(() => toast('Cobrança enviada.')).catch(e => { if (e && e.name !== 'AbortError') toast('Não deu para compartilhar. Use "Só a imagem" e "Só o texto".'); });
  } else { baixar(r.nome, r.blob); toast('Imagem baixada: anexe na conversa que vai abrir.'); abrirWhats(pid); }
}
function abrirWhats(pid) {
  const raw = salvarTel(pid), txt = $('#cMsg') ? $('#cMsg').value : '';
  const num = raw ? (raw.length <= 11 ? '55' + raw : raw) : '';
  window.open(`https://wa.me/${num}?text=${encodeURIComponent(txt)}`, '_blank');
}
function copiar(txt) {
  const ok = () => toast('Texto copiado.');
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok).catch(() => { const t = $('#cMsg'); if (t) { t.select(); document.execCommand('copy'); ok(); } });
  else { const t = $('#cMsg'); if (t) { t.select(); document.execCommand('copy'); ok(); } }
}

/* ---------------------------------------------------------------- pessoas: recebi, receber */
function folhaRecebi(pid) {
  const p = pessoa(pid), d = deveMes(pid, U.mes);
  L = { modo:'recebi', pid, valor:fmtValorIn(Math.max(0, d.falta).toFixed(2)), conta:(ativos(D.contas).find(c => c.tipo !== 'credito') || {}).id || contaPadrao(), data:hoje() };
  abrirFolha(cabFolha(`Recebi de ${esc(p.nome)}`, `Abate dos gastos de ${mesNome(U.mes)}`) + `
    <div class="fld"><label for="rValor">Valor</label><input id="rValor" class="txt valor-in" inputmode="decimal" data-l="valor" value="${esc(L.valor)}"></div>
    <div class="fld"><span class="l">Entrou em</span><div class="chips">${ativos(D.contas).map(c => `<button type="button" class="chip ${L.conta === c.id ? 'on' : ''}" data-a="rconta" data-v="${c.id}">${selo(c)}${esc(c.nome)}</button>`).join('')}</div></div>
    <div class="fld"><label for="rData">Data</label><input id="rData" type="date" class="txt" data-l="data" value="${L.data}"></div>
    <div class="acoes"><button type="button" class="btn" data-a="fecharFolha">Cancelar</button><button type="button" class="btn pri" data-a="salvarRecebi">Registrar</button></div>`);
}
function folhaReceberPg(id) {
  const r = D.receber.find(x => x.id === id); if (!r) return;
  L = { modo:'receberPg', id, valor:fmtValorIn(r2(r.valor - r.pago).toFixed(2)), conta:(ativos(D.contas).find(c => c.tipo !== 'credito') || {}).id || contaPadrao(), data:hoje() };
  abrirFolha(cabFolha(`Recebi de ${esc(pessoa(r.pessoa_id).nome)}`, `Falta ${BRL(r.valor - r.pago)}`) + `
    <div class="fld"><label for="rValor">Quanto recebeu</label><input id="rValor" class="txt valor-in" inputmode="decimal" data-l="valor" value="${esc(L.valor)}"></div>
    <div class="fld"><span class="l">Entrou em</span><div class="chips">${ativos(D.contas).map(c => `<button type="button" class="chip ${L.conta === c.id ? 'on' : ''}" data-a="rconta" data-v="${c.id}">${selo(c)}${esc(c.nome)}</button>`).join('')}</div></div>
    <p class="dica-campo">${r.tipo === 'emprestimo' ? 'A devolução de empréstimo não conta como receita sua.' : 'Entra como receita no mês aberto.'}</p>
    <div class="acoes"><button type="button" class="btn" data-a="fecharFolha">Cancelar</button><button type="button" class="btn pri" data-a="salvarReceberPg">Registrar</button></div>`);
}
function folhaEditarReceber(id) {
  const r = D.receber.find(x => x.id === id); if (!r) return;
  L = { modo:'editarReceber', id, valor:fmtValorIn(r.valor), desc:r.motivo || '', ate:r.ate || '' };
  abrirFolha(cabFolha(`${r.tipo === 'emprestimo' ? 'Empréstimo' : 'A receber'} · ${esc(pessoa(r.pessoa_id).nome)}`, r.pago ? `Já recebido ${BRL(r.pago)}` : '') + `
    <div class="fld"><label for="erValor">Valor total</label><input id="erValor" class="txt" inputmode="decimal" data-l="valor" value="${esc(L.valor)}"></div>
    <div class="fld"><label for="erDesc">Motivo</label><input id="erDesc" class="txt" data-l="desc" value="${esc(L.desc)}"></div>
    <div class="fld"><label for="erAte">Combinado até</label><input id="erAte" type="date" class="txt" data-l="ate" value="${L.ate}"></div>
    <div class="acoes"><button type="button" class="btn perigo" data-a="excluirReceber" data-v="${id}">${ic('trash','sm')}Excluir</button><button type="button" class="btn pri" data-a="salvarReceber">Salvar</button></div>`);
}

/* ---------------------------------------------------------------- metas */
function folhaMeta(id) {
  const m = D.metas.find(x => x.id === id); if (!m) return;
  const mens = mensalMeta(m);
  L = { modo:'meta', id, guardar:fmtValorIn(mens ? mens.toFixed(2) : '') };
  abrirFolha(cabFolha(esc(m.nome), `${BRL(m.guardado)} de ${BRL(m.alvo)}`) + `
    <div class="barra" style="margin-bottom:14px"><i style="width:${Math.min(100, m.guardado / m.alvo * 100).toFixed(1)}%"></i></div>
    <div class="previa">${mens ? `Plano: guardar <b>${BRL(mens)}</b> por mês${m.ate ? ` até ${mesLabel(m.ate).toLowerCase()}` : ''}.` : 'Sem plano mensal.'} Falta ${BRL(Math.max(0, m.alvo - m.guardado))}.</div>
    <div class="grupo">${tog(m.obrigatoria, 'metaObrig', m.id, 'Obrigatória', 'O valor do mês sai do disponível para gastar, como uma conta fixa')}</div>
    <div class="fld" style="margin-top:16px"><label for="mGuardar">Guardei agora</label><input id="mGuardar" class="txt" inputmode="decimal" data-l="guardar" value="${esc(L.guardar)}"></div>
    <div class="acoes"><button type="button" class="btn" data-a="editarMeta" data-v="${m.id}">Editar</button><button type="button" class="btn pri" data-a="guardei" data-v="${m.id}">${ic('plus','sm')}Somar ao guardado</button></div>`);
}
function folhaNovaMeta(id) {
  const m = id ? D.metas.find(x => x.id === id) : null;
  L = { modo:'novaMeta', id:m ? m.id : null, nome:m ? m.nome : '', alvo:m ? fmtValorIn(m.alvo) : '', tem:m ? fmtValorIn(m.guardado) : '',
        ate:(m && m.ate) || mkAdd(mesAberto(), 6), mensalV:m && m.mensal ? fmtValorIn(m.mensal) : '', planoModo:m && m.mensal ? 'mensal' : 'data',
        obrig:m ? m.obrigatoria : true, dia:m ? m.dia_lembrete : 7 };
  pintarNovaMeta();
}
function pintarNovaMeta() {
  const ops = Array.from({ length:60 }, (_, i) => mkAdd(mesAberto(), i));
  abrirFolha(cabFolha(L.id ? 'Editar meta' : 'Nova meta', 'O app monta o plano para você') + `
    <div class="fld"><label for="mNome">Para quê</label><input id="mNome" class="txt" placeholder="Ex.: viagem, carro, reserva" data-l="nome" value="${esc(L.nome)}"></div>
    <div class="linha2"><div class="fld"><label for="mAlvo">Quanto quer juntar</label><input id="mAlvo" class="txt" inputmode="decimal" placeholder="0,00" data-l="alvo" value="${esc(L.alvo)}"></div>
      <div class="fld"><label for="mTem">Já tem guardado</label><input id="mTem" class="txt" inputmode="decimal" placeholder="0,00" data-l="tem" value="${esc(L.tem)}"></div></div>
    <div class="seg" style="margin-bottom:14px"><button type="button" data-a="mModo" data-v="data" class="${L.planoModo === 'data' ? 'on' : ''}">Tenho uma data</button><button type="button" data-a="mModo" data-v="mensal" class="${L.planoModo === 'mensal' ? 'on' : ''}">Tenho um valor por mês</button></div>
    ${L.planoModo === 'data' ? `<div class="fld"><label for="mAte">Até quando</label><select id="mAte" class="txt" data-c="mAte">${ops.map(m => `<option value="${m}" ${m === L.ate ? 'selected' : ''}>${mesLabel(m)}</option>`).join('')}</select></div>`
      : `<div class="fld"><label for="mMensal">Quanto por mês</label><input id="mMensal" class="txt" inputmode="decimal" placeholder="0,00" data-l="mensalV" value="${esc(L.mensalV)}"></div>`}
    <div class="previa" id="mPlano"></div>
    <div class="grupo">${tog(L.obrig, 'mObrig', '', 'Obrigatória', 'Conta como despesa todo mês: não é "se sobrar", é guardar sempre')}</div>
    <div class="fld" style="margin-top:14px"><label for="mDia">Lembrar todo dia</label><select id="mDia" class="txt" data-c="mDia">${Array.from({ length:28 }, (_, i) => i + 1).map(n => `<option value="${n}" ${n === +L.dia ? 'selected' : ''}>Dia ${n}</option>`).join('')}</select></div>
    <div class="acoes">${L.id ? `<button type="button" class="btn perigo" data-a="excluirMeta" data-v="${L.id}">${ic('trash','sm')}Excluir</button>` : `<button type="button" class="btn" data-a="fecharFolha">Cancelar</button>`}
      <button type="button" class="btn pri" data-a="salvarMeta">${L.id ? 'Salvar' : 'Criar meta'}</button></div>`);
  planoMeta();
}
function planoMeta() {
  const el = $('#mPlano'); if (!el || !L) return;
  const alvo = lerValor(L.alvo), tem = lerValor(L.tem), falta = Math.max(0, alvo - tem);
  if (!alvo) { el.textContent = 'Preencha quanto quer juntar para ver o plano.'; return; }
  if (L.planoModo === 'data') { const n = Math.max(1, mDiff(mesAberto(), L.ate) + 1);
    el.innerHTML = `Guardar <b>${BRL(falta / n)}</b> por mês, durante ${n} ${n === 1 ? 'mês' : 'meses'}, até ${mesLabel(L.ate).toLowerCase()}.${L.obrig ? ' Esse valor sai do disponível para gastar todo mês.' : ''}`; }
  else { const mv = lerValor(L.mensalV); if (!mv) { el.textContent = 'Diga quanto consegue guardar por mês.'; return; }
    const n = Math.ceil(falta / mv); el.innerHTML = `Guardando <b>${BRL(mv)}</b> por mês, você chega lá em ${n} ${n === 1 ? 'mês' : 'meses'}: ${mesLabel(mkAdd(mesAberto(), Math.max(0, n - 1))).toLowerCase()}.`; }
}

/* ---------------------------------------------------------------- WhatsApp automático */
let vigiaWa = null;
function folhaWhats() {
  L = { modo:'whats', qr:'', ocupado:false };
  pintarWhats();
  zap('estado').then(r => { D.wa = Object.assign(D.wa || {}, { estado:r.estado, numero:r.numero }); if (L && L.modo === 'whats') pintarWhats(); render(); }).catch(() => {});
}
function pintarWhats() {
  const w = D.wa || {}, est = w.estado || 'desconectado';
  const nAuto = D.pessoas.filter(p => p.cobrar_auto && p.ativo !== false).length;
  abrirFolha(cabFolha('WhatsApp automático', 'Cobranças saem do seu número') + `
    <div class="grupo" style="margin-bottom:14px"><div class="cel"><span class="ic ${est === 'conectado' ? 'ok' : ''}">${ic(est === 'conectado' ? 'check' : 'msg')}</span>
      <span class="meio"><b>${est === 'conectado' ? 'Conectado' : est === 'conectando' ? 'Esperando a leitura do QR code' : 'Desconectado'}</b><small>${est === 'conectado' && w.numero ? 'Número ' + esc(w.numero) : est === 'conectando' ? 'Leia o código abaixo com o celular' : 'Conecte para as cobranças saírem sozinhas'}</small></span></div></div>
    ${est === 'conectando' && L.qr ? `<div class="qr"><img src="${L.qr.startsWith('data:') ? L.qr : 'data:image/png;base64,' + L.qr}" alt="QR code do WhatsApp"></div>
      <p class="dica-campo" style="margin-bottom:12px">No celular do número que vai mandar as cobranças: WhatsApp → <b>Configurações</b> (ou os três pontinhos) → <b>Aparelhos conectados</b> → <b>Conectar um aparelho</b> → leia este código. O código muda a cada meio minuto; se vencer, toque em "Novo código".</p>` : ''}
    <div class="acoes">${est === 'conectado'
      ? `<button type="button" class="btn" data-a="waDesconectar">Desconectar</button><button type="button" class="btn pri" data-a="waTestar">${ic('msg','sm')}Enviar teste para mim</button></div>
        ${exemploCob() ? `<div class="acoes" style="margin-top:8px"><button type="button" class="btn" style="flex:1" data-a="waExemplo">Ver uma cobrança de exemplo no meu WhatsApp</button>` : '<div>'}`
      : `<button type="button" class="btn" data-a="waAtualizar">${ic('refresh','sm')}Atualizar</button><button type="button" class="btn pri" data-a="waConectar">${est === 'conectando' ? 'Novo código' : 'Conectar'}</button>`}</div>
    <p class="dica-campo" style="margin-top:12px">${nAuto ? `Cobrança automática ligada para ${nAuto} ${nAuto === 1 ? 'pessoa' : 'pessoas'}.` : 'Nenhuma pessoa com cobrança automática ainda.'} Para ligar, vá em Ajustes → Pessoas → escolha a pessoa → "Cobrar automático pelo WhatsApp".</p>
    <p class="dica-campo" style="margin-top:6px">Como funciona: no mês seguinte, um dia depois que fecha o último cartão que a pessoa usou, às 9h, sai a imagem do comprovante com uma mensagem curta. No 1º mês de cada pessoa você vê e aprova no Início; depois vai sozinha. Quem já pagou tudo não recebe.</p>`);
  clearInterval(vigiaWa);
  if (est === 'conectando') vigiaWa = setInterval(async () => {
    if (!L || L.modo !== 'whats' || $('#ov').hidden) { clearInterval(vigiaWa); return; }
    try { const r = await zap('estado'); if (r.estado !== (D.wa || {}).estado) { D.wa = Object.assign(D.wa || {}, { estado:r.estado, numero:r.numero }); if (r.estado === 'conectado') toast('WhatsApp conectado.'); pintarWhats(); render(); } } catch (e) {}
  }, 3000);
}
// pessoa com gastos no mês aberto (ou no anterior) para o exemplo
function exemploCob() {
  for (const k of [mesAberto(), mkAdd(mesAberto(), -1)]) { const p = D.pessoas.filter(x => !x.eu && x.reembolsa !== false && x.ativo !== false).map(x => ({ p:x, d:deveMes(x.id, k) })).sort((a, b) => b.d.gasto - a.d.gasto)[0];
    if (p && p.d.itens.length) return { pid:p.p.id, nome:p.p.nome, k }; }
  return null;
}
function folhaAprovar(id) {
  const c = D.cobs.find(x => x.id === id); if (!c) return;
  L = { modo:'aprovar', id, img:'', texto:'', valor:c.valor, carregando:true, falhou:'' };
  pintarAprovar();
  zap('previa', { pessoa_id:c.pessoa_id, mes:c.mes }).then(r => { if (!L || L.id !== id) return; L.img = r.png; L.texto = r.texto; L.valor = r.valor; L.carregando = false; pintarAprovar(); })
    .catch(e => { if (!L || L.id !== id) return; L.carregando = false; L.falhou = e.message; pintarAprovar(); });
}
function pintarAprovar() {
  const c = D.cobs.find(x => x.id === L.id), p = pessoa(c.pessoa_id);
  abrirFolha(cabFolha(`Cobrança de ${esc(p.nome)}`, `${mesLabel(c.mes)} · ${BRL(L.valor)}`) + `
    ${L.carregando ? `<div class="vazio">${ic('clock')}Preparando a imagem…</div>` : L.falhou ? `<div class="vazio">Não deu para montar a prévia: ${esc(L.falhou)}</div>`
      : `<img class="previa-img" src="data:image/png;base64,${L.img}" alt="Comprovante">
         <div class="fld" style="margin-top:12px"><span class="l">Mensagem que vai junto</span><div class="legenda-previa">${esc(L.texto)}</div></div>`}
    ${c.status === 'erro' && c.erro ? `<p class="dica-campo" style="margin-bottom:8px">Última tentativa: ${esc(c.erro)}</p>` : ''}
    <p class="dica-campo" style="margin-bottom:12px">Vai para o WhatsApp ${esc(p.telefone || '(sem número)')}${waLigado() ? '' : '. Seu WhatsApp está desconectado: ela fica na fila e sai quando conectar'}.${p.cobrar_aprovado ? '' : ` Depois desta, as cobranças de ${esc(p.nome)} vão sozinhas.`}</p>
    <div class="acoes"><button type="button" class="btn" data-a="cancelarCob" data-v="${c.id}">Não enviar</button>
      <button type="button" class="btn pri" data-a="enviarCob" data-v="${c.id}" ${L.carregando ? 'disabled' : ''}>${ic('msg','sm')}Aprovar e enviar</button></div>`);
}

/* ---------------------------------------------------------------- bancos (Pluggy) */
function folhaBancos() {
  L = { modo:'bancos', itens:null, escolha:{}, erro:'', previa:null, ocupado:false };
  pintarBancos();
  pluggy('contas').then(r => { if (!L || L.modo !== 'bancos') return; L.itens = r.itens || [];
    L.itens.forEach(i => i.contas.forEach(a => { L.escolha[a.id] = a.ligada || a.sugerida || ''; })); pintarBancos(); })
    .catch(e => { if (L && L.modo === 'bancos') { L.erro = e.message; pintarBancos(); } });
}
function pintarBancos() {
  const its = L.itens, nLig = its ? its.reduce((s, i) => s + i.contas.filter(a => a.ligada).length, 0) : 0;
  const mudou = its && its.some(i => i.contas.some(a => (L.escolha[a.id] || '') !== (a.ligada || '')));
  const dt = iso => iso ? new Date(iso).toLocaleDateString('pt-BR') : '';
  const opcoes = a => ativos(D.contas).filter(c => (c.tipo === 'credito') === (a.tipo === 'credito')).map(c => [c.id, c.nome]).concat([['novo', 'Criar conta nova'], ['', 'Não importar']]);
  abrirFolha(cabFolha('Bancos', 'Lançamentos automáticos pelo Meu Pluggy') + (L.erro ? `<div class="vazio">Não deu para falar com a Pluggy: ${esc(L.erro)}</div>` : !its ? `<div class="vazio">${ic('clock')}Buscando seus bancos…</div>` : `
    ${its.map(i => `<div class="sec" style="margin-top:6px"><div class="sec-t"><h2>${esc(i.nome)}</h2><span class="etq ${i.status === 'UPDATED' ? '' : 'warn'}">${i.status === 'UPDATED' ? 'atualizado' : esc(i.status)}</span></div>
      <p class="dica-campo" style="margin-bottom:6px">${i.atualizado ? 'Banco atualizou em ' + new Date(i.atualizado).toLocaleString('pt-BR', { dateStyle:'short', timeStyle:'short' }) : ''}${i.consentimento ? ' · autorização até ' + dt(i.consentimento) : ''}${i.erro ? ' · ' + esc(i.erro) : ''}</p>
      ${i.contas.length ? i.contas.map(a => `<div class="meta-card"><div class="meta-top"><div><b>${esc(a.nome)}</b><div class="dica-campo">${a.tipo === 'credito' ? 'Cartão' : 'Conta'} final ${esc(a.final)}${a.ligada ? ' · ligada' : a.sugerida ? ' · sugestão' : ''}</div></div></div>
        <div class="chips rola">${opcoes(a).sort((x, y) => (y[0] === (L.escolha[a.id] || '')) - (x[0] === (L.escolha[a.id] || ''))).map(([v, n]) => `<button type="button" class="chip ${(L.escolha[a.id] || '') === v ? 'on' : ''}" data-a="bLigar" data-v="${a.id}|${v}">${v && v !== 'novo' ? selo(conta(v)) : ''}${esc(n)}</button>`).join('')}</div></div>`).join('')
        : `<div class="grupo">${vazio('A Pluggy não mandou as contas deste banco agora. Tente de novo daqui a pouco.', 'bank')}</div>`}</div>`).join('')}
    ${mudou ? `<div class="acoes"><button type="button" class="btn pri" style="flex:1" data-a="bSalvar">Salvar ligações</button></div>` : ''}
    ${!mudou && nLig ? `<div class="acoes"><button type="button" class="btn" data-a="bPrevia">Ver prévia</button><button type="button" class="btn pri" data-a="bImportar">Importar agora</button></div>` : ''}
    ${L.previa ? previaHtml(L.previa) : ''}
    <p class="dica-campo" style="margin-top:12px">Como funciona: o que já está lançado no app e bate com o banco (mesmo valor e mês) só é ligado, sem repetir. O resto entra como lançamento do banco; o que o app não souber classificar fica em Extrato → Para revisar. Transferências entre suas contas, investimentos e pagamento de fatura não entram. O Meu Pluggy atualiza uma vez por dia; depois da primeira importação, o app busca sozinho.</p>
    <div class="fld" style="margin-top:14px"><label for="bItem">Ligou outro banco no Meu Pluggy? Cole o código do item</label><div style="display:flex;gap:8px"><input id="bItem" class="txt" placeholder="ex.: c162c994-3efd-…" autocomplete="off"><button type="button" class="btn fino" data-a="bAdicionar">Adicionar</button></div></div>`));
}
function previaHtml(p) {
  return `<div class="sec"><div class="sec-t"><h2>${p.importado ? 'Importado' : 'Prévia'}</h2></div><div class="grupo">
    ${p.contas.map(c => `<div class="cel"><span class="meio"><b>${esc(c.conta)}</b><small class="wrap">${c.ligados} já estavam no app · ${c.novos} novos${c.revisar ? ' (' + c.revisar + ' para revisar)' : ''}${c.estornos ? ' · ' + c.estornos + ' estornos fora' : ''} · ${c.ignorados} não entram</small></span></div>`).join('')}
    </div>${!p.importado && p.exemplos && p.exemplos.length ? `<div class="sec-t" style="margin-top:10px"><h2>Alguns dos novos</h2></div><div class="grupo">${p.exemplos.map(e => `<div class="cel"><span class="meio"><b>${esc(e.descricao)}</b><small>${esc(e.conta)} · ${dBR(e.data)} · conta de ${mesCurto(e.mes)}${e.revisar ? ' · para revisar' : ''}</small></span><span class="valor ${e.tipo === 'entrada' ? 'v-in' : ''}">${e.tipo === 'entrada' ? '+ ' : ''}${BRL(e.valor)}</span></div>`).join('')}</div>` : ''}
    ${p.estornos && p.estornos.length ? `<p class="dica-campo" style="margin-top:8px">Estornos no cartão ainda não entram sozinhos: ${p.estornos.map(e => esc(e.descricao) + ' ' + BRL(e.valor)).join(', ')}.</p>` : ''}</div>`;
}

/* ---------------------------------------------------------------- cadastros */
function folhaPessoa(id) {
  const p = id ? pessoa(id) : null;
  L = { modo:'pessoa', id, nome:p ? p.nome : '', tel:p ? p.telefone || '' : '', reembolsa:p ? p.reembolsa !== false : true, eu:p ? p.eu : false, auto:p ? !!p.cobrar_auto : false, aprovado:p ? !!p.cobrar_aprovado : false };
  pintarPessoa();
}
function pintarPessoa() {
  const usos = L.id ? D.tx.filter(t => t.pessoa_id === L.id || t.de_pessoa_id === L.id).length : 0;
  abrirFolha(cabFolha(L.id ? 'Editar pessoa' : 'Nova pessoa') + `
    <div class="fld"><label for="pNome">Nome</label><input id="pNome" class="txt" data-l="nome" value="${esc(L.nome)}"></div>
    ${L.eu ? '' : `<div class="fld"><label for="pTel">WhatsApp</label><input id="pTel" class="txt" inputmode="tel" placeholder="Ex.: 22999998888" data-l="tel" value="${esc(L.tel)}"></div>
    <div class="grupo" style="margin-bottom:14px">${tog(L.reembolsa, 'pReemb', '', 'Me reembolsa', 'Ligado: o que ela gasta nos seus cartões vira "a receber". Desligado: conta como gasto seu.')}
      ${L.reembolsa ? tog(L.auto, 'pAuto', '', 'Cobrar automático pelo WhatsApp', !(L.tel || '').replace(/\D/g, '') ? 'Preencha o WhatsApp dela acima para ligar.'
        : L.aprovado ? 'Vai sozinha todo mês, um dia depois do fechamento do cartão, às 9h.' : 'No 1º mês você vê e aprova no Início. Depois vai sozinha, um dia depois do fechamento do cartão, às 9h.') : ''}</div>`}
    <div class="acoes">${L.id && !L.eu ? `<button type="button" class="btn perigo" data-a="excluirPessoa" data-v="${L.id}">${ic('trash','sm')}${usos ? 'Esconder' : 'Excluir'}</button>` : `<button type="button" class="btn" data-a="fecharFolha">Cancelar</button>`}
      <button type="button" class="btn pri" data-a="salvarPessoa">Salvar</button></div>
    ${usos ? `<p class="dica-campo" style="margin-top:10px">Tem ${usos} lançamentos ligados a ela. "Esconder" tira da lista, mas mantém o histórico.</p>` : ''}`);
}
function folhaCat(id) {
  const c = id ? categoria(id) : null;
  L = { modo:'cat', id, nome:c ? c.nome : '', icone:c ? c.icone || 'bag' : 'bag' };
  pintarCat();
}
function pintarCat() {
  const usos = L.id ? D.tx.filter(t => t.categoria_id === L.id).length : 0;
  abrirFolha(cabFolha(L.id ? 'Editar categoria' : 'Nova categoria') + `
    <div class="fld"><label for="cNome">Nome</label><input id="cNome" class="txt" data-l="nome" value="${esc(L.nome)}"></div>
    <div class="fld"><span class="l">Ícone</span><div class="chips">${ICONES_CAT.map(i => `<button type="button" class="chip ${L.icone === i ? 'on' : ''}" data-a="cIcone" data-v="${i}" aria-label="${i}">${ic(i)}</button>`).join('')}</div></div>
    <div class="acoes">${L.id ? `<button type="button" class="btn perigo" data-a="excluirCat" data-v="${L.id}">${ic('trash','sm')}${usos ? 'Esconder' : 'Excluir'}</button>` : `<button type="button" class="btn" data-a="fecharFolha">Cancelar</button>`}
      <button type="button" class="btn pri" data-a="salvarCat">Salvar</button></div>`);
}
function folhaConta2(id) {
  const c = id ? conta(id) : null;
  L = { modo:'conta', id, nome:c ? c.nome : '', tipo:c ? c.tipo : 'credito', fecha:c && c.fecha ? String(c.fecha) : '', vence:c && c.vence ? String(c.vence) : '', dono:c ? c.dono_pessoa_id || eu().id : eu().id,
        cor:c ? c.cor || '' : '', sigla:c ? c.sigla || '' : '', logo:c ? c.logo || '' : '', final:c ? c.final || '' : '' };
  pintarConta2();
}
function pintarConta2() {
  const usos = L.id ? D.tx.filter(t => t.conta_id === L.id).length : 0;
  abrirFolha(cabFolha(L.id ? 'Editar cartão ou conta' : 'Novo cartão ou conta') + `
    <div class="fld"><label for="kNome">Nome</label><input id="kNome" class="txt" placeholder="Ex.: Nubank, Santander" data-l="nome" value="${esc(L.nome)}"></div>
    <div class="fld"><span class="l">Banco</span>
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">${selo({ logo:L.logo, sigla:L.sigla, cor:L.cor, tipo:L.tipo }, 46)}
        <span class="dica-campo" style="flex:1">${L.logo ? 'Usando a sua imagem.' : L.sigla ? 'Selo com a cor do banco.' : 'Escolha o banco ou use uma imagem.'}</span></div>
      <div class="chips rola">${BANCOS.map(([n, sg, cor]) => `<button type="button" class="chip ${!L.logo && L.sigla === sg && L.cor === cor ? 'on' : ''}" data-a="kBanco" data-v="${esc(n)}">${selo({ sigla:sg, cor }, 18)}${esc(n)}</button>`).join('')}</div>
      <div class="linha-acoes" style="margin-top:8px"><label class="btn fino" for="kLogo">${ic('download','sm')}Usar uma imagem</label><input id="kLogo" type="file" accept="image/*" hidden>
        ${L.logo || L.sigla ? `<button type="button" class="btn fino" data-a="kSemLogo">Tirar</button>` : ''}</div>
      <span class="dica-campo">Dica: um print do logo no app do banco serve. A imagem é reduzida e guardada só para você.</span></div>
    <div class="fld"><span class="l">Tipo</span><div class="seg">${[['credito','Cartão de crédito'],['conta','Conta'],['pix','Pix'],['dinheiro','Dinheiro']].map(([v, t]) => `<button type="button" data-a="kTipo" data-v="${v}" class="${L.tipo === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    ${L.tipo === 'credito' ? `<div class="linha2"><div class="fld"><label for="kFecha">Fecha dia</label><input id="kFecha" class="txt" inputmode="numeric" data-l="fecha" value="${esc(L.fecha)}"></div>
      <div class="fld"><label for="kVence">Vence dia</label><input id="kVence" class="txt" inputmode="numeric" data-l="vence" value="${esc(L.vence)}"></div></div>
      <div class="fld"><label for="kFinal">Final do cartão (opcional)</label><input id="kFinal" class="txt" inputmode="numeric" maxlength="4" placeholder="Ex.: 4821" data-l="final" value="${esc(L.final)}"></div>` : ''}
    <div class="fld"><span class="l">De quem são os gastos</span><div class="chips">${D.pessoas.filter(p => p.ativo !== false).map(p => `<button type="button" class="chip ${L.dono === p.id ? 'on' : ''}" data-a="kDono" data-v="${p.id}">${esc(p.eu ? 'Você' : p.nome)}</button>`).join('')}</div>
      <span class="dica-campo">Ao lançar com este cartão, a pessoa já vem escolhida. Útil para um cartão que só outra pessoa usa.</span></div>
    <div class="acoes">${L.id ? `<button type="button" class="btn perigo" data-a="excluirConta" data-v="${L.id}">${ic('trash','sm')}${usos ? 'Esconder' : 'Excluir'}</button>` : `<button type="button" class="btn" data-a="fecharFolha">Cancelar</button>`}
      <button type="button" class="btn pri" data-a="salvarConta">Salvar</button></div>`);
}
function folhaFixa(id) {
  const f = id ? D.fixas.find(x => x.id === id) : null;
  L = { modo:'fixa', id, nome:f ? f.nome : 'Salário', valor:f && f.valor_esperado ? fmtValorIn(f.valor_esperado) : '', regra:f ? f.regra : 'util', n:f ? f.n : 5, dia:f ? f.dia : 5,
        sabado:f ? f.sabado : true, conta:f ? f.conta_id : (ativos(D.contas).find(c => c.tipo === 'conta') || {}).id || contaPadrao() };
  pintarFixa();
}
function pintarFixa() {
  const prox = [1,2,3].map(i => proximaData(L, mkAdd(mesHoje(), i)));
  abrirFolha(cabFolha(L.id ? 'Receita que se repete' : 'Nova receita que se repete') + `
    <div class="fld"><label for="fNome">Nome</label><input id="fNome" class="txt" data-l="nome" value="${esc(L.nome)}"></div>
    <div class="fld"><label for="fValor">Valor normal</label><input id="fValor" class="txt" inputmode="decimal" data-l="valor" value="${esc(L.valor)}"></div>
    <div class="fld"><span class="l">Quando costuma cair</span><div class="seg">
      <button type="button" data-a="fRegra" data-v="util" class="${L.regra === 'util' ? 'on' : ''}">Dia útil</button>
      <button type="button" data-a="fRegra" data-v="fixo" class="${L.regra === 'fixo' ? 'on' : ''}">Dia fixo</button>
      <button type="button" data-a="fRegra" data-v="ultimo" class="${L.regra === 'ultimo' ? 'on' : ''}">Último dia útil</button></div></div>
    ${L.regra !== 'ultimo' ? `<div class="fld"><label for="fN">${L.regra === 'util' ? 'Qual dia útil' : 'Dia do mês'}</label>
      <select id="fN" class="txt" data-c="fN">${Array.from({ length:L.regra === 'util' ? 10 : 31 }, (_, i) => i + 1).map(n => `<option value="${n}" ${(L.regra === 'util' ? L.n : L.dia) === n ? 'selected' : ''}>${L.regra === 'util' ? n + 'º dia útil' : 'Dia ' + n}</option>`).join('')}</select></div>` : ''}
    ${L.regra === 'util' ? `<div class="grupo" style="margin-bottom:14px">${tog(L.sabado, 'fSabado', '', 'Sábado conta como dia útil', 'É a regra da CLT para o pagamento do salário')}</div>` : ''}
    <div class="fld"><span class="l">Cai em</span><div class="chips">${ativos(D.contas).filter(c => c.tipo !== 'credito').map(c => `<button type="button" class="chip ${L.conta === c.id ? 'on' : ''}" data-a="fConta" data-v="${c.id}">${selo(c)}${esc(c.nome)}</button>`).join('')}</div></div>
    <div class="previa">Próximas: ${prox.map(d => `<b>${diaSem(d)} ${dBR(d)}</b>`).join(', ')}.<br><span class="muted">Quando os bancos estiverem ligados, o app reconhece sozinho quando cair e aprende a variação normal do valor.</span></div>
    <div class="acoes">${L.id ? `<button type="button" class="btn perigo" data-a="excluirFixa" data-v="${L.id}">${ic('trash','sm')}Excluir</button>` : `<button type="button" class="btn" data-a="fecharFolha">Cancelar</button>`}
      <button type="button" class="btn pri" data-a="salvarFixa">Salvar</button></div>`);
}
function folhaLembrete(id) {
  const l = D.lembretes.find(x => x.id === id); if (!l) return;
  abrirFolha(cabFolha(esc(l.nome), `Vence ${diaSem(l.vence)} ${dBR(l.vence)}${l.valor ? ' · ' + BRL(l.valor) : ''}`) + `
    <p class="dica-campo" style="margin-bottom:14px">${l.repete_mensal ? 'Repete todo mês: ao marcar como paga, a do mês seguinte já fica criada.' : 'Conta única.'}${l.debito_auto ? ' Débito automático.' : ''}</p>
    <div class="acoes"><button type="button" class="btn perigo" data-a="excluirLembrete" data-v="${l.id}">${ic('trash','sm')}Excluir</button>
      <button type="button" class="btn pri" data-a="pagoLembrete" data-v="${l.id}">${ic('check','sm')}${l.pago_em ? 'Desmarcar paga' : 'Marcar como paga'}</button></div>
    ${!l.pago_em && l.valor ? `<p class="dica-campo" style="margin-top:10px">Ao marcar como paga, o valor também entra como gasto no mês aberto.</p>` : ''}`);
}
function folhaInstalar() {
  abrirFolha(cabFolha('Instalar o app', 'Fica como um aplicativo na tela de início') + `<div class="grupo">
    <div class="cel"><span class="ic">1</span><span class="meio"><b>iPhone: abra no Safari</b><small class="wrap">Toque em Compartilhar (o quadrado com a seta)</small></span></div>
    <div class="cel"><span class="ic">2</span><span class="meio"><b>Adicionar à Tela de Início</b><small class="wrap">Role a lista até achar</small></span></div>
    <div class="cel"><span class="ic">3</span><span class="meio"><b>Abra pelo ícone novo</b><small class="wrap">Na próxima etapa, é por ele que as notificações vão chegar</small></span></div></div>
    <p class="dica-campo" style="margin-top:12px">No Android, o Chrome mostra "Instalar app" no menu dos três pontos.</p>
    <div class="acoes"><button type="button" class="btn pri bloco" data-a="fecharFolha">Entendi</button></div>`);
}
function folhaTexto(titulo, rot, campo, valor, acao, extra) {
  L = { modo:'texto', valor:valor || '' };
  abrirFolha(cabFolha(titulo) + `<div class="fld"><label for="tCampo">${rot}</label><input id="tCampo" class="txt" ${campo === 'valor' ? 'inputmode="decimal"' : ''} data-l="valor" value="${esc(L.valor)}"></div>
    ${extra || ''}<div class="acoes"><button type="button" class="btn" data-a="fecharFolha">Cancelar</button><button type="button" class="btn pri" data-a="${acao}">Salvar</button></div>`);
}

/* ---------------------------------------------------------------- arquivos */
function baixar(nome, conteudo, tipo) {
  const b = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type:tipo || 'text/plain' });
  const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
const csvCel = v => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function csvDe(lista) {
  const cab = ['data','mes_da_conta','tipo','descricao','valor','categoria','cartao_conta','de_quem','reembolso_de','status','parcela','origem'];
  const linhas = lista.map(t => [t.data, t.mes, t.emprestimo ? 'emprestimo' : t.tipo, t.descricao, t.valor.toFixed(2).replace('.', ','), t.tipo === 'saida' ? categoria(t.categoria_id).nome : '',
    conta(t.conta_id).nome, t.pessoa_id ? nomePessoa(t.pessoa_id) : '', t.de_pessoa_id ? pessoa(t.de_pessoa_id).nome : '', t.status, t.parcela_de > 1 ? t.parcela_n + '/' + t.parcela_de : '', t.origem]);
  return '﻿' + [cab].concat(linhas).map(l => l.map(csvCel).join(';')).join('\r\n');
}

/* ================================================================ tema, toast */
function aplicarTema(v) {
  if (v === 'claro') document.documentElement.setAttribute('data-theme', 'light');
  else if (v === 'escuro') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  try { localStorage.setItem('gcaf-tema', v); } catch (e) {}
}
let toastTimer = null;
function toast(msg) { $('#toastTxt').textContent = msg; $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3600); }

/* ================================================================ ações */
const A = {
  ir: v => ir(v),
  whats: () => folhaWhats(),
  bancos: () => folhaBancos(),
  bLigar: v => { const [a, c] = v.split('|'); L.escolha[a] = c; L.previa = null; pintarBancos(); },
  bSalvar: () => tentar(async () => {
    for (const i of L.itens) for (const a of i.contas) { const e = L.escolha[a.id] || ''; if (e === (a.ligada || '')) continue;
      const r = await pluggy('ligar', { account_id:a.id, conta_id:e && e !== 'novo' ? e : null, criar:e === 'novo' }); a.ligada = r.conta_id || null; L.escolha[a.id] = a.ligada || ''; }
    await carregar(); pintarBancos(); render(); toast('Ligações salvas. Veja a prévia antes de importar.'); }),
  bPrevia: () => tentar(async () => { toast('Montando a prévia… pode levar alguns segundos.'); L.previa = await pluggy('previa'); pintarBancos(); }),
  bImportar: () => confirmar('Importar agora?', 'Os lançamentos que batem com o que você já lançou só são ligados. Os outros entram no app; o que precisar de um olhar fica em Extrato → Para revisar.', 'Importar',
    () => tentar(async () => { toast('Importando… pode levar alguns segundos.'); const r = await pluggy('importar'); await carregar(); L = { modo:'bancos', itens:null, escolha:{}, previa:Object.assign(r, { importado:true }) };
      folhaBancos(); L.previa = Object.assign(r, { importado:true }); render(); toast(`${r.novos} novos, ${r.ligados} ligados aos que você já tinha.`); })),
  bAdicionar: () => tentar(async () => { const v = ($('#bItem') || {}).value || ''; await pluggy('adicionar_item', { item_id:v.trim() }); toast('Banco adicionado.'); folhaBancos(); }),
  revisado: v => tentar(async () => { const n = await alterar('gf_lancamentos', v, { revisar:false }); numerar([n], ['valor']); trocarNaLista(D.tx, [n]); fecharFolha(); render(); toast('Revisado.'); }),
  revisarTodos: () => { const ids = D.tx.filter(t => t.revisar).map(t => t.id);
    confirmar(`Marcar ${ids.length} como revisados?`, 'Eles saem da lista "Para revisar" do jeito que estão.', 'Marcar', () => tentar(async () => {
      for (let i = 0; i < ids.length; i += 200) { const l = await alterarVarios('gf_lancamentos', ids.slice(i, i + 200), { revisar:false }); numerar(l, ['valor']); trocarNaLista(D.tx, l); }
      U.f.tipo = 'todos'; fecharFolha(); render(); toast('Pronto.'); })); },
  notif: () => folhaNotif(),
  pushLigar: () => tentar(async () => { await ligarPush(); L.estado = await estadoPush(); pintarNotif(); render(); toast('Notificações ligadas. Toque em "Enviar uma de teste".'); }),
  pushDesligar: () => tentar(async () => { await desligarPush(); L.estado = await estadoPush(); pintarNotif(); toast('Notificações desligadas neste celular.'); }),
  pushTestar: () => tentar(async () => { await zap('push_testar'); toast('Enviada. Deve chegar em alguns segundos.'); }),
  notifTipo: v => { const n = Object.assign({}, D.cfg.notif || {}); n[v] = !notifOn(v); D.cfg.notif = n; pintarNotif(); salvarCfg({ notif:n }).catch(erro); },
  waAtualizar: () => tentar(async () => { const r = await zap('estado'); D.wa = Object.assign(D.wa || {}, { estado:r.estado, numero:r.numero }); pintarWhats(); render(); }),
  waConectar: () => tentar(async () => { toast('Gerando o código…'); const r = await zap('conectar'); D.wa = Object.assign(D.wa || {}, { estado:r.estado }); L.qr = r.qr || ''; pintarWhats(); render(); if (r.estado === 'conectado') toast('Já estava conectado.'); }),
  waTestar: () => tentar(async () => { await zap('testar'); toast('Teste enviado. Confira no seu WhatsApp.'); }),
  waExemplo: () => { const e = exemploCob(); if (!e) return; tentar(async () => { toast('Montando o exemplo…'); await zap('testar', { pessoa_id:e.pid, mes:e.k }); toast(`Exemplo da cobrança de ${e.nome} (${mesNome(e.k)}) enviado só para você.`); }); },
  waDesconectar: () => confirmar('Desconectar o WhatsApp?', 'As cobranças automáticas param até você conectar de novo.', 'Desconectar', () => tentar(async () => { await zap('desconectar'); D.wa = Object.assign(D.wa || {}, { estado:'desconectado', numero:null }); folhaWhats(); render(); }), true),
  aprovarCob: v => folhaAprovar(v),
  enviarCob: v => tentar(async () => { const r = await zap('enviar', { id:v }); await recarregarCobs(); const c = D.cobs.find(x => x.id === v);
    if (c) { const p = pessoa(c.pessoa_id); if (r.status === 'enviada' && !p.cobrar_aprovado) p.cobrar_aprovado = true; }
    fecharFolha(); render(); toast(r.status === 'enviada' ? 'Cobrança enviada.' : r.aviso || 'Aprovada.'); }),
  cancelarCob: v => confirmar('Não enviar esta cobrança?', 'Ela sai da lista. Você ainda pode cobrar à mão em Pessoas.', 'Não enviar', () => tentar(async () => { await zap('cancelar', { id:v }); await recarregarCobs(); fecharFolha(); render(); toast('Não vai ser enviada.'); })),
  irMes: v => { U.mes = v; ir('inicio'); },
  maisMenu: () => folhaMais(),
  conta: () => folhaConta(),
  atualizar: () => tentar(async () => { await carregar(); render(); toast('Atualizado.'); }),
  fecharFolha: () => fecharFolha(),
  confirmarOk: () => { const f = CONFIRMA; CONFIRMA = null; if (f) f(); },
  mes: v => { U.mes = mkAdd(U.mes, +v); render(); },
  filtro: v => { U.f.tipo = v; render(); },
  filtroConta: v => { const c = U.f.contas; if (!v) U.f.contas = []; else if (v === '*cred') U.f.contas = ativos(D.contas).filter(x => x.tipo === 'credito').map(x => x.id); else if (c.includes(v)) c.splice(c.indexOf(v), 1); else c.push(v); render(); },
  filtroQuem: v => { U.f.quem = U.f.quem === v && v !== 'todos' ? 'todos' : v; render(); },
  calc: () => folhaCalc(),
  fecharMes: () => { const ab = mesAberto(), prox = mkAdd(ab, 1), s = stats(ab);
    confirmar(`Fechar ${mesNome(ab)}?`, `Despesas ${BRL(s.meus + s.terc)} · receitas ${BRL(s.recPropria + s.recTerc)}. Depois de fechar, o que você lançar entra em <b>${mesNome(prox)}</b>. Dá para reabrir depois.`, `Fechar ${mesNome(ab)}`,
      () => tentar(async () => { const fech = Object.assign({}, D.cfg.fechamentos || {}); fech[ab] = { em:new Date().toISOString(), despesas:r2(s.meus + s.terc), receitas:r2(s.recPropria + s.recTerc) };
        await salvarCfg({ mes_aberto:prox, fechamentos:fech }); U.mes = prox; fecharFolha(); render(); toast(`${cap(mesNome(ab))} fechado. Agora ${mesNome(prox)} está aberto.`); })); },
  reabrir: v => confirmar(`Reabrir ${mesNome(v)}?`, `O que você lançar volta a entrar em ${mesNome(v)} até fechar de novo.`, 'Reabrir',
      () => tentar(async () => { await salvarCfg({ mes_aberto:v }); U.mes = v; fecharFolha(); render(); toast(`${cap(mesNome(v))} reaberto.`); })),
  tx: v => folhaTx(v),
  editarTx: v => folhaEditarTx(v),
  eTodas: v => { L.todas = v === '1'; pintarEditarTx(); },
  econta: v => { L.conta = v; pintarEditarTx(); }, epessoa: v => { L.pessoa = v; pintarEditarTx(); }, ecat: v => { L.cat = v; pintarEditarTx(); },
  ede: v => { L.de = v; pintarEditarTx(); }, emes: v => { L.mes = mkAdd(L.mes, +v); pintarEditarTx(); },
  salvarEdicao: () => salvarEdicao(),
  pagoTx: v => tentar(async () => { const t = D.tx.find(x => x.id === v); const n = await alterar('gf_lancamentos', v, { status:t.status === 'PAGO' ? 'PENDENTE' : 'PAGO' });
    numerar([n], ['valor']); trocarNaLista(D.tx, [n]); fecharFolha(); render(); toast(n.status === 'PAGO' ? 'Marcado como pago.' : 'Marcado como pendente.'); }),
  excluirTx: v => { const t = D.tx.find(x => x.id === v);
    confirmar('Excluir lançamento?', `${esc(t.descricao)} · ${BRL(t.valor)}. Não tem como desfazer.`, 'Excluir', () => tentar(async () => {
      if (t.pluggy_tx_id) await pluggy('ignorar', { ids:[t.pluggy_tx_id] }); // não trazer do banco de novo
      await apagar('gf_lancamentos', [v]); D.tx = D.tx.filter(x => x.id !== v); fecharFolha(); render(); toast('Lançamento excluído.'); }), true); },
  excluirGrupo: v => { const t = D.tx.find(x => x.id === v), g = grupoDe(t), pagos = g.filter(x => x.status === 'PAGO').length;
    confirmar(`Excluir ${g.length} parcelas?`, `Apaga ${esc(t.descricao.replace(/\s*\(\d+\/\d+\)$/, ''))} por completo: ${g.length} parcelas, ${BRL(soma(g))}.${pagos ? ` ${pagos} já ${pagos === 1 ? 'está marcada' : 'estão marcadas'} como paga.` : ''} Não tem como desfazer.`,
      'Excluir tudo', () => tentar(async () => { const ids = g.map(x => x.id), doBanco = g.map(x => x.pluggy_tx_id).filter(Boolean); if (doBanco.length) await pluggy('ignorar', { ids:doBanco }); await apagar('gf_lancamentos', ids); D.tx = D.tx.filter(x => !ids.includes(x.id)); fecharFolha(); render(); toast(`${ids.length} parcelas excluídas.`); }), true); },
  lancar: v => folhaLancar(v),
  ltipo: v => { const de = L.tipo; L.tipo = v; if ((v === 'emprestei' || v === 'receber') && (!L.pessoa || pessoa(L.pessoa).eu)) L.pessoa = (D.pessoas.find(p => !p.eu && p.ativo !== false) || {}).id;
    if ((v === 'receita' || v === 'emprestei') && conta(L.conta).tipo === 'credito') L.conta = (ativos(D.contas).find(c => c.tipo !== 'credito') || {}).id || L.conta;
    if (v === 'gasto' && de !== 'gasto') L.pessoa = conta(L.conta).dono_pessoa_id || eu().id; pintarLancar(); },
  lcat: v => { L.cat = v; pintarLancar(); },
  lconta: v => { L.conta = v; if (L.tipo === 'gasto') L.pessoa = conta(v).dono_pessoa_id || eu().id; pintarLancar(); },
  lpessoa: v => { L.pessoa = v; pintarLancar(); },
  lde: v => { L.de = v; pintarLancar(); },
  lparc: v => { L.parc = +v; pintarLancar(); },
  lparcModo: v => { L.parcModo = v; pintarLancar(); },
  lmes: v => { L.mes = v; pintarLancar(); },
  lfixa: () => { L.fixa = !L.fixa; pintarLancar(); },
  lmensal: () => { L.mensal = !L.mensal; pintarLancar(); },
  ldeb: () => { L.deb = !L.deb; pintarLancar(); },
  salvarL: () => salvarLancamento(),
  recebi: v => folhaRecebi(v),
  rconta: v => { L.conta = v; document.querySelectorAll('[data-a="rconta"]').forEach(b => b.classList.toggle('on', b.dataset.v === v)); },
  salvarRecebi: () => { const v = r2(lerValor(L.valor)); if (!(v > 0)) { toast('Digite o valor.'); return; }
    tentar(async () => { const p = pessoa(L.pid); const novos = await gravar('gf_lancamentos', [{ tipo:'entrada', data:L.data || hoje(), mes:U.mes, descricao:'Reembolso ' + p.nome, valor:v,
      conta_id:L.conta, pessoa_id:eu().id, de_pessoa_id:L.pid, status:'PAGO', origem:'manual' }]); numerar(novos, ['valor']); D.tx.push(...novos);
      fecharFolha(); render(); toast(`Recebido de ${p.nome}: ${BRL(v)}.`); }); },
  cobrar: v => folhaCobranca(v),
  imgCobranca: v => reciboImagem(v),
  enviarCobranca: v => enviarCobranca(v),
  copiarCobranca: () => copiar($('#cMsg') ? $('#cMsg').value : ''),
  abrirWhats: v => abrirWhats(v),
  compras: v => { const d = deveMes(v, U.mes); abrirFolha(cabFolha(`Compras de ${esc(pessoa(v).nome)}`, `${mesLabel(U.mes)} · ${BRL(d.gasto)}`) + `<div class="grupo">${d.itens.sort((a, b) => b.data.localeCompare(a.data)).map(linhaTx).join('')}</div>`); },
  receberPg: v => folhaReceberPg(v),
  salvarReceberPg: () => { const r = D.receber.find(x => x.id === L.id), v = r2(lerValor(L.valor)); if (!(v > 0)) { toast('Digite o valor.'); return; }
    tentar(async () => { const pago = r2(Math.min(r.valor, r.pago + v));
      const n = await alterar('gf_receber', r.id, { pago, quitado_em:pago >= r.valor - 0.004 ? new Date().toISOString() : null }); numerar([n], ['valor','pago']); trocarNaLista(D.receber, [n]);
      const novos = await gravar('gf_lancamentos', [{ tipo:'entrada', data:hoje(), mes:mesAberto(), descricao:(r.tipo === 'emprestimo' ? 'Devolução de empréstimo · ' : '') + pessoa(r.pessoa_id).nome + (r.motivo ? ' · ' + r.motivo : ''),
        valor:v, conta_id:L.conta, pessoa_id:eu().id, de_pessoa_id:r.tipo === 'emprestimo' ? r.pessoa_id : null, status:'PAGO', origem:'manual', emprestimo:r.tipo === 'emprestimo' }]);
      numerar(novos, ['valor']); D.tx.push(...novos);
      fecharFolha(); render(); toast(pago >= r.valor - 0.004 ? 'Quitado!' : `Recebido. Faltam ${BRL(r.valor - pago)}.`); }); },
  cobrarReceber: v => { const r = D.receber.find(x => x.id === v), p = pessoa(r.pessoa_id), f = r2(r.valor - r.pago);
    L = { modo:'cobranca', pid:p.id, tel:p.telefone || '' };
    const msg = `Oi, ${p.nome}! Tudo bem?\n\nPassando para lembrar ${r.tipo === 'emprestimo' ? 'do empréstimo' : 'do valor'}${r.motivo ? ' (' + r.motivo + ')' : ''}: *${BRL(f)}*${r.pago ? ` (de ${BRL(r.valor)}, já recebi ${BRL(r.pago)})` : ''}${r.ate ? `, combinado para ${dBR(r.ate)}` : ''}.\n\nPode mandar o Pix quando der. Valeu!`;
    abrirFolha(cabFolha(`Cobrar ${esc(p.nome)}`, BRL(f)) + `<div class="fld"><label for="cMsg">Mensagem</label><textarea id="cMsg" class="txt" rows="7">${esc(msg)}</textarea></div>
      <div class="fld"><label for="cTel">WhatsApp</label><input id="cTel" class="txt" inputmode="tel" data-l="tel" value="${esc(L.tel)}"></div>
      <div class="acoes"><button type="button" class="btn" data-a="copiarCobranca">Copiar texto</button><button type="button" class="btn pri" data-a="abrirWhats" data-v="${p.id}">${ic('msg','sm')}Abrir WhatsApp</button></div>`); },
  editarReceber: v => folhaEditarReceber(v),
  salvarReceber: () => { const v = r2(lerValor(L.valor)); if (!(v > 0)) { toast('Digite o valor.'); return; }
    tentar(async () => { const n = await alterar('gf_receber', L.id, { valor:v, motivo:L.desc || null, ate:L.ate || null }); numerar([n], ['valor','pago']); trocarNaLista(D.receber, [n]); fecharFolha(); render(); toast('Salvo.'); }); },
  excluirReceber: v => confirmar('Excluir?', 'Some de Pessoas e dos lembretes. O Pix do empréstimo, se houver, continua no extrato.', 'Excluir', () => tentar(async () => {
    await apagar('gf_receber', [v]); D.receber = D.receber.filter(x => x.id !== v); fecharFolha(); render(); toast('Excluído.'); }), true),
  meta: v => folhaMeta(v),
  novaMeta: () => folhaNovaMeta(),
  editarMeta: v => folhaNovaMeta(v),
  mModo: v => { L.planoModo = v; pintarNovaMeta(); },
  mObrig: (v, el) => { L.obrig = !L.obrig; el.querySelector('.tog').classList.toggle('on', L.obrig); el.setAttribute('aria-checked', L.obrig); planoMeta(); },
  salvarMeta: () => { const alvo = r2(lerValor(L.alvo)), mv = r2(lerValor(L.mensalV));
    if (!L.nome.trim() || !alvo) { toast('Preencha para quê e quanto quer juntar.'); return; }
    if (L.planoModo === 'mensal' && !mv) { toast('Diga quanto consegue guardar por mês.'); return; }
    const campos = { nome:L.nome.trim(), alvo, guardado:r2(lerValor(L.tem)), ate:L.planoModo === 'data' ? L.ate : null, mensal:L.planoModo === 'mensal' ? mv : null, obrigatoria:L.obrig, dia_lembrete:+L.dia || 7 };
    tentar(async () => { const n = L.id ? await alterar('gf_metas', L.id, campos) : (await gravar('gf_metas', [campos]))[0]; numerar([n], ['alvo','guardado','mensal']); trocarNaLista(D.metas, [n]);
      fecharFolha(); U.tela = 'metas'; render(); toast(L && L.id ? 'Meta salva.' : 'Meta salva.'); }); },
  metaObrig: v => tentar(async () => { const m = D.metas.find(x => x.id === v); const n = await alterar('gf_metas', v, { obrigatoria:!m.obrigatoria }); numerar([n], ['alvo','guardado','mensal']); trocarNaLista(D.metas, [n]); folhaMeta(v); render(); }),
  guardei: v => { const add = r2(lerValor(L.guardar)); if (!(add > 0)) { toast('Digite quanto guardou.'); return; }
    tentar(async () => { const m = D.metas.find(x => x.id === v), g = r2(m.guardado + add);
      const n = await alterar('gf_metas', v, { guardado:g, concluida_em:g >= m.alvo ? new Date().toISOString() : null }); numerar([n], ['alvo','guardado','mensal']); trocarNaLista(D.metas, [n]);
      fecharFolha(); render(); toast(g >= m.alvo ? 'Meta alcançada! Parabéns.' : `Guardado. Faltam ${BRL(m.alvo - g)}.`); }); },
  excluirMeta: v => confirmar('Excluir meta?', 'Não tem como desfazer.', 'Excluir', () => tentar(async () => { await apagar('gf_metas', [v]); D.metas = D.metas.filter(x => x.id !== v); fecharFolha(); render(); toast('Meta excluída.'); }), true),
  verConta: v => { U.f = { q:'', tipo:'todos', contas:[v], quem:'todos' }; ir('extrato'); },
  editarConta: v => folhaConta2(v || null),
  kTipo: v => { L.tipo = v; pintarConta2(); },
  kBanco: v => { const b = BANCOS.find(x => x[0] === v); if (!b) return; L.sigla = b[1]; L.cor = b[2]; L.logo = ''; if (!L.nome.trim()) L.nome = b[0]; pintarConta2(); },
  kSemLogo: () => { L.logo = ''; L.sigla = ''; L.cor = ''; pintarConta2(); }, kDono: v => { L.dono = v; pintarConta2(); },
  salvarConta: () => { if (!L.nome.trim()) { toast('Dê um nome.'); return; }
    const campos = { nome:L.nome.trim(), banco:L.nome.trim(), tipo:L.tipo, fecha:L.tipo === 'credito' ? (parseInt(L.fecha, 10) || null) : null, vence:L.tipo === 'credito' ? (parseInt(L.vence, 10) || null) : null, dono_pessoa_id:L.dono || null, cor:L.cor || null, sigla:L.sigla || null, logo:L.logo || null, final:L.tipo === 'credito' ? ((L.final || '').replace(/\D/g, '').slice(-4) || null) : null };
    if (campos.fecha && (campos.fecha < 1 || campos.fecha > 31) || campos.vence && (campos.vence < 1 || campos.vence > 31)) { toast('Dia de fechamento e vencimento: de 1 a 31.'); return; }
    tentar(async () => { const n = L.id ? await alterar('gf_contas', L.id, campos) : (await gravar('gf_contas', [Object.assign({ ordem:D.contas.length + 1 }, campos)]))[0]; trocarNaLista(D.contas, [n]); fecharFolha(); render(); toast('Salvo.'); }); },
  excluirConta: v => { const usos = D.tx.filter(t => t.conta_id === v).length;
    confirmar(usos ? 'Esconder?' : 'Excluir?', usos ? `Tem ${usos} lançamentos. Ele sai das listas, mas o histórico continua.` : 'Não tem como desfazer.', usos ? 'Esconder' : 'Excluir', () => tentar(async () => {
      if (usos) { const n = await alterar('gf_contas', v, { ativo:false }); trocarNaLista(D.contas, [n]); } else { await apagar('gf_contas', [v]); D.contas = D.contas.filter(x => x.id !== v); }
      fecharFolha(); render(); toast('Pronto.'); }), true); },
  editarFixa: v => folhaFixa(v || null),
  fRegra: v => { L.regra = v; pintarFixa(); }, fSabado: () => { L.sabado = !L.sabado; pintarFixa(); }, fConta: v => { L.conta = v; pintarFixa(); },
  salvarFixa: () => { if (!L.nome.trim()) { toast('Dê um nome.'); return; }
    const campos = { nome:L.nome.trim(), valor_esperado:r2(lerValor(L.valor)) || null, regra:L.regra, n:+L.n || 5, dia:+L.dia || 5, sabado:!!L.sabado, conta_id:L.conta || null };
    tentar(async () => { const n = L.id ? await alterar('gf_receitas_fixas', L.id, campos) : (await gravar('gf_receitas_fixas', [campos]))[0]; numerar([n], ['valor_esperado']); trocarNaLista(D.fixas, [n]); fecharFolha(); render(); toast('Salvo.'); }); },
  excluirFixa: v => confirmar('Excluir?', 'Os lançamentos já feitos continuam.', 'Excluir', () => tentar(async () => { await apagar('gf_receitas_fixas', [v]); D.fixas = D.fixas.filter(x => x.id !== v); fecharFolha(); render(); }), true),
  lembrete: v => folhaLembrete(v),
  pagoLembrete: v => tentar(async () => { const l = D.lembretes.find(x => x.id === v);
    if (l.pago_em) { const n = await alterar('gf_lembretes', v, { pago_em:null }); numerar([n], ['valor']); trocarNaLista(D.lembretes, [n]); fecharFolha(); render(); toast('Desmarcado.'); return; }
    const n = await alterar('gf_lembretes', v, { pago_em:new Date().toISOString() }); numerar([n], ['valor']); trocarNaLista(D.lembretes, [n]);
    if (l.valor) { const c = ativos(D.contas).find(c => c.tipo === 'conta') || ativos(D.contas)[0];
      const novos = await gravar('gf_lancamentos', [{ tipo:'saida', data:hoje(), mes:mesAberto(), descricao:l.nome, valor:l.valor, conta_id:c ? c.id : null,
        categoria_id:(D.cats.find(c => /fixo/i.test(c.nome)) || ativos(D.cats)[0] || {}).id || null, pessoa_id:eu().id, status:'PAGO', fixa:l.repete_mensal, origem:'manual' }]);
      numerar(novos, ['valor']); D.tx.push(...novos); }
    if (l.repete_mensal) { const prox = diaNoMes(mkAdd(l.vence.slice(0,7), 1), +l.vence.slice(8));
      const [nv] = await gravar('gf_lembretes', [{ nome:l.nome, valor:l.valor, vence:prox, repete_mensal:true, debito_auto:l.debito_auto, avisar:l.avisar }]); numerar([nv], ['valor']); D.lembretes.push(nv); }
    fecharFolha(); render(); toast(l.repete_mensal ? 'Paga. A do mês que vem já está nos lembretes.' : 'Marcada como paga.'); }),
  excluirLembrete: v => confirmar('Excluir conta?', 'Some dos lembretes.', 'Excluir', () => tentar(async () => { await apagar('gf_lembretes', [v]); D.lembretes = D.lembretes.filter(x => x.id !== v); fecharFolha(); render(); }), true),
  cadastros: v => { U.cad = v; ir('cadastros'); },
  editarPessoa: v => folhaPessoa(v || null),
  pReemb: () => { L.reembolsa = !L.reembolsa; pintarPessoa(); },
  pAuto: () => { if (!L.auto && !(L.tel || '').replace(/\D/g, '')) { toast('Preencha o WhatsApp dela primeiro.'); return; } L.auto = !L.auto; pintarPessoa(); },
  salvarPessoa: () => { if (!L.nome.trim()) { toast('Dê um nome.'); return; }
    const campos = { nome:L.nome.trim(), telefone:(L.tel || '').replace(/\D/g, '') || null, reembolsa:L.eu ? false : L.reembolsa };
    campos.cobrar_auto = !L.eu && L.reembolsa && !!L.auto && !!campos.telefone;
    const ligou = campos.cobrar_auto && !(L.id && pessoa(L.id).cobrar_auto);
    tentar(async () => { const n = L.id ? await alterar('gf_pessoas', L.id, campos) : (await gravar('gf_pessoas', [Object.assign({ ordem:D.pessoas.length + 1 }, campos)]))[0]; trocarNaLista(D.pessoas, [n]); fecharFolha(); render();
      toast(ligou && !waLigado() ? 'Salvo. Falta conectar o WhatsApp em Ajustes.' : 'Salvo.'); }); },
  excluirPessoa: v => { const usos = D.tx.filter(t => t.pessoa_id === v || t.de_pessoa_id === v).length;
    confirmar(usos ? 'Esconder pessoa?' : 'Excluir pessoa?', usos ? `Tem ${usos} lançamentos ligados. Ela sai das listas, mas o histórico continua.` : 'Não tem como desfazer.', usos ? 'Esconder' : 'Excluir', () => tentar(async () => {
      if (usos) { const n = await alterar('gf_pessoas', v, { ativo:false }); trocarNaLista(D.pessoas, [n]); } else { await apagar('gf_pessoas', [v]); D.pessoas = D.pessoas.filter(x => x.id !== v); }
      fecharFolha(); render(); toast('Pronto.'); }), true); },
  editarCat: v => folhaCat(v || null),
  cIcone: v => { L.icone = v; pintarCat(); },
  salvarCat: () => { if (!L.nome.trim()) { toast('Dê um nome.'); return; }
    tentar(async () => { const campos = { nome:L.nome.trim(), icone:L.icone }; const n = L.id ? await alterar('gf_categorias', L.id, campos) : (await gravar('gf_categorias', [Object.assign({ ordem:D.cats.length + 1 }, campos)]))[0];
      trocarNaLista(D.cats, [n]); fecharFolha(); render(); toast('Salvo.'); }); },
  excluirCat: v => { const usos = D.tx.filter(t => t.categoria_id === v).length;
    confirmar(usos ? 'Esconder categoria?' : 'Excluir categoria?', usos ? `Tem ${usos} lançamentos. Ela sai das listas, mas o histórico continua.` : 'Não tem como desfazer.', usos ? 'Esconder' : 'Excluir', () => tentar(async () => {
      if (usos) { const n = await alterar('gf_categorias', v, { ativo:false }); trocarNaLista(D.cats, [n]); } else { await apagar('gf_categorias', [v]); D.cats = D.cats.filter(x => x.id !== v); }
      fecharFolha(); render(); toast('Pronto.'); }), true); },
  metaGastos: () => folhaTexto('Meta de gastos do mês', 'Quanto você quer gastar por mês (0 desliga)', 'valor', D.cfg.meta_gastos ? fmtValorIn(D.cfg.meta_gastos) : '', 'salvarMetaGastos',
    '<p class="dica-campo" style="margin-bottom:14px">Com a meta ligada, o "Disponível para gastar" conta a partir dela, e não das receitas.</p>'),
  salvarMetaGastos: () => tentar(async () => { await salvarCfg({ meta_gastos:r2(lerValor(L.valor)) }); fecharFolha(); render(); toast('Salvo.'); }),
  meuNome: () => folhaTexto('Seu nome', 'Como quer ser chamado', 'texto', D.cfg.nome || '', 'salvarNome'),
  salvarNome: () => tentar(async () => { await salvarCfg({ nome:(L.valor || '').trim() || null }); $('#avatar').textContent = ((D.cfg.nome || USUARIO.email || 'G')[0] || 'G').toUpperCase(); fecharFolha(); render(); toast('Salvo.'); }),
  tema: v => { aplicarTema(v); D.cfg.tema = v; render(); if (!$('#ov').hidden) folhaConta(); sb.from('gf_config').update({ tema:v }).eq('user_id', USUARIO.id).then(() => {}); },
  instalar: () => folhaInstalar(),
  backupCsv: () => { baixar(`gca-finance-lancamentos-${hoje()}.csv`, csvDe(D.tx.slice().sort((a, b) => a.data.localeCompare(b.data))), 'text/csv;charset=utf-8'); toast('Planilha baixada.'); },
  csvRel: () => { const l = baseRel(mesesDoPeriodo()).sort((a, b) => a.data.localeCompare(b.data)); baixar(`gca-finance-relatorio-${hoje()}.csv`, csvDe(l), 'text/csv;charset=utf-8'); toast('Planilha baixada.'); },
  backupJson: () => { baixar(`gca-finance-backup-${hoje()}.json`, JSON.stringify({ versao:VERSAO, gerado:new Date().toISOString(), ...D }, null, 1), 'application/json'); toast('Backup baixado.'); },
  importarFatura: () => confirmar('Trazer novidades do FATURA?', 'Traz só o que você lançou no FATURA e ainda não está aqui. Nada é apagado nem alterado.', 'Trazer', () => tentar(async () => {
    const { data, error } = await sb.rpc('gf_importar_fatura'); if (error) throw error; await carregar(); fecharFolha(); render();
    toast(data && data.ok ? `${data.lancamentos} lançamentos novos vieram do FATURA.` : (data && data.motivo) || 'Nada novo.'); })),
  sair: () => confirmar('Sair?', 'Para entrar de novo, use seu e-mail e senha.', 'Sair', async () => { await sb.auth.signOut(); location.reload(); }),
  relQuem: () => { U.rel.quem = U.rel.quem === 'meus' ? 'todos' : 'meus'; render(); },
  rel: v => { const [k, val] = v.split(':'); U.rel[k] = val; if (k === 'por' && val === 'cat') U.rel.cat = 'ALL'; render(); },
  grupoRel: v => { const l = baseRel(mesesDoPeriodo()).filter(t => chaveRel(t).k === v).sort((a, b) => b.data.localeCompare(a.data)); if (!l.length) return;
    abrirFolha(cabFolha(esc(chaveRel(l[0]).n), `${l.length} ${l.length === 1 ? 'compra' : 'compras'} · ${BRL(soma(l))}`) + `<div class="grupo">${l.map(linhaTx).join('')}</div>`); },
  entrar: () => entrar(),
  esqueci: () => esqueci(),
};

/* ================================================================ eventos */
document.addEventListener('click', e => {
  if (e.target.id === 'ov') { fecharFolha(); return; }
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const fn = A[el.dataset.a]; if (fn) { e.preventDefault(); fn(el.dataset.v, el); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#ov').hidden) fecharFolha(); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { U.f.q = t.value; pintarLista(); return; }
  if (t.dataset.l && L) {
    if (t.dataset.l === 'parcLivre') { const n = parseInt(t.value, 10); if (n >= 1 && n <= 120) { L.parc = n; document.querySelectorAll('[data-a="lparc"]').forEach(b => b.classList.remove('on')); previaParcela(); } return; }
    L[t.dataset.l] = t.value;
    if (L.modo === 'novaMeta') planoMeta(); else if (L.modo === 'novo') { previaParcela(); if (t.dataset.l === 'data' && L.tipo !== 'conta' && !L.mes) { /* mês automático acompanha a data */ } }
  }
});
function lerLogo(arq) {
  if (!arq || !/^image\//.test(arq.type)) { toast('Escolha uma imagem.'); return; }
  const url = URL.createObjectURL(arq), img = new Image();
  img.onload = () => { const T = 96, cv = document.createElement('canvas'); cv.width = T; cv.height = T; const x = cv.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, T, T);
    const lado = Math.min(img.width, img.height); x.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, T, T);
    let d = cv.toDataURL('image/png'); if (d.length > 55000) d = cv.toDataURL('image/jpeg', 0.85);
    URL.revokeObjectURL(url); if (!L || L.modo !== 'conta') return; L.logo = d; pintarConta2(); };
  img.onerror = () => { URL.revokeObjectURL(url); toast('Não deu para abrir essa imagem.'); };
  img.src = url;
}
document.addEventListener('change', e => {
  const t = e.target, c = t.dataset.c;
  if (t.id === 'kLogo') { lerLogo(t.files && t.files[0]); return; }
  if (t.dataset.l === 'data' && L && L.modo === 'novo') { pintarLancar(); return; }
  if (t.dataset.l === 'parcLivre' && L) { pintarLancar(); return; }
  if (!c) return;
  if (c === 'relDe') { U.rel.de = t.value; render(); }
  if (c === 'relAte') { U.rel.ate = t.value; render(); }
  if (c === 'mAte') { L.ate = t.value; planoMeta(); }
  if (c === 'mDia') { L.dia = +t.value; }
  if (c === 'fN') { if (L.regra === 'util') L.n = +t.value; else L.dia = +t.value; pintarFixa(); }
});
window.addEventListener('online', () => { $('#offline').hidden = true; });
window.addEventListener('offline', () => { $('#offline').hidden = false; });

/* ================================================================ entrar */
function telaEntrar(msg) {
  $('#topo').hidden = true; $('#menu').hidden = true;
  $('#tela').className = 'login gut';
  $('#tela').innerHTML = `<form class="login-caixa" id="fEntrar" autocomplete="on">
    <img class="logo-login logo-p-claro" src="logo-completa-clara.png" alt="GCA Finance"><img class="logo-login logo-p-escuro" src="logo-completa.png" alt="GCA Finance"><h1>Entrar</h1><p class="muted" style="margin-bottom:22px">Entre com o mesmo e-mail e senha do FATURA.</p>
    ${msg ? `<div class="erro">${esc(msg)}</div>` : ''}
    <div class="fld"><label for="eEmail">E-mail</label><input id="eEmail" name="email" type="email" class="txt" autocomplete="username" required></div>
    <div class="fld"><label for="eSenha">Senha</label><input id="eSenha" name="password" type="password" class="txt" autocomplete="current-password" required></div>
    <button type="submit" class="btn pri bloco" id="bEntrar">Entrar</button>
    <button type="button" class="link" data-a="esqueci" style="margin-top:16px;display:block">Esqueci a senha</button>
  </form>`;
  $('#fEntrar').addEventListener('submit', ev => { ev.preventDefault(); entrar(); });
}
async function entrar() {
  const email = $('#eEmail').value.trim(), senha = $('#eSenha').value;
  if (!email || !senha) return;
  $('#bEntrar').disabled = true; $('#bEntrar').textContent = 'Entrando…';
  const { error } = await sb.auth.signInWithPassword({ email, password:senha });
  if (error) { telaEntrar(/invalid/i.test(error.message) ? 'E-mail ou senha não conferem.' : 'Não deu para entrar: ' + error.message); $('#eEmail').value = email; return; }
  iniciar();
}
async function esqueci() {
  const email = ($('#eEmail') && $('#eEmail').value.trim()) || '';
  if (!email) { toast('Digite seu e-mail primeiro.'); return; }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo:location.origin + location.pathname });
  toast(error ? 'Não deu: ' + error.message : 'Se o e-mail existir, chega um link para trocar a senha.');
}
async function iniciar() {
  const { data:{ session } } = await sb.auth.getSession();
  if (!session) { telaEntrar(); return; }
  USUARIO = session.user;
  $('#tela').className = 'tela gut';
  $('#tela').innerHTML = '<div class="carregando">Carregando seus dados…</div>';
  try { await carregar(); }
  catch (e) { console.error(e); $('#tela').innerHTML = `<div class="vazio" style="margin-top:40px">${navigator.onLine === false ? 'Sem internet.' : 'Não deu para carregar: ' + esc(e.message)}<div class="acoes"><button type="button" class="btn pri" data-a="atualizar">Tentar de novo</button></div></div>`; return; }
  $('#topo').hidden = false; $('#menu').hidden = false;
  $('#avatar').textContent = ((D.cfg.nome || USUARIO.email || 'G')[0] || 'G').toUpperCase();
  render();
}
sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') setTimeout(folhaNovaSenha, 600); });
function folhaNovaSenha() {
  L = { modo:'senha', valor:'' };
  abrirFolha(cabFolha('Nova senha') + `<div class="fld"><label for="nSenha">Nova senha (mínimo 6 caracteres)</label><input id="nSenha" type="password" class="txt" autocomplete="new-password" data-l="valor"></div>
    <div class="acoes"><button type="button" class="btn pri bloco" data-a="salvarSenha">Salvar nova senha</button></div>`);
}
A.salvarSenha = async () => { if ((L.valor || '').length < 6) { toast('A senha precisa ter pelo menos 6 caracteres.'); return; }
  const { error } = await sb.auth.updateUser({ password:L.valor }); if (error) { toast('Não deu: ' + error.message); return; } fecharFolha(); toast('Senha trocada.'); iniciar(); };
try { const t = localStorage.getItem('gcaf-tema'); if (t) aplicarTema(t); } catch (e) {}
if (!navigator.onLine) $('#offline').hidden = false;
// versão nova: o celular confere ao abrir e ao voltar para o app; quando chega, recarrega sozinho (se não tiver janela aberta)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const tinha = !!navigator.serviceWorker.controller; let recarregou = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache:'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinha || recarregou) return; recarregou = true;
    if ($('#ov').hidden) location.reload(); else toast('Chegou uma versão nova. Ela entra quando você fechar e abrir o app.');
  });
}
iniciar();
