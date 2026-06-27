import React, { useState, useMemo } from "react";

/* =========================================================================
   PREMISSAS FISCAIS — 2026
   Salário mínimo: R$ 1.621,00 | Teto INSS: R$ 8.475,55
   IRRF: tabela tradicional + redutor da Lei 15.270/2025 (isenção até R$ 5.000)
   Simples Nacional: Anexos III e V (faixas por RBT12)
   ========================================================================= */

const TETO_INSS = 8475.55;
const DEDUCAO_DEPENDENTE = 189.59;
const DESCONTO_SIMPLIFICADO = 607.2;
const SALARIO_MINIMO = 1621.0;

function inssEmpregado(salario) {
  const faixas = [
    { lim: 1621.0, aliq: 0.075 },
    { lim: 2902.84, aliq: 0.09 },
    { lim: 4354.27, aliq: 0.12 },
    { lim: 8475.55, aliq: 0.14 },
  ];
  const base = Math.min(salario, TETO_INSS);
  let inss = 0, ant = 0;
  for (const f of faixas) {
    if (base <= ant) break;
    inss += (Math.min(base, f.lim) - ant) * f.aliq;
    ant = f.lim;
  }
  return inss;
}

function inssProLabore(pl) { return 0.11 * Math.min(pl, TETO_INSS); }

function tabelaIRRF(base) {
  if (base <= 2259.2) return 0;
  if (base <= 2826.65) return base * 0.075 - 169.44;
  if (base <= 3751.05) return base * 0.15 - 381.44;
  if (base <= 4664.68) return base * 0.225 - 662.77;
  return base * 0.275 - 896.0;
}

function irrf2026(rendimento, inss, dep) {
  const baseLegal = rendimento - inss - dep * DEDUCAO_DEPENDENTE;
  const baseSimpl = rendimento - DESCONTO_SIMPLIFICADO;
  const base = Math.max(0, Math.min(baseLegal, baseSimpl));
  let imposto = Math.max(0, tabelaIRRF(base));
  if (rendimento <= 5000) imposto = 0;
  else if (rendimento <= 7350) imposto = Math.max(0, imposto - (978.62 - 0.133145 * rendimento));
  return Math.max(0, imposto);
}

const ANEXOS = {
  III: [
    { ate: 180000, nom: 0.06, ded: 0 },
    { ate: 360000, nom: 0.112, ded: 9360 },
    { ate: 720000, nom: 0.135, ded: 17640 },
    { ate: 1800000, nom: 0.16, ded: 35640 },
    { ate: 3600000, nom: 0.21, ded: 125640 },
    { ate: 4800000, nom: 0.33, ded: 648000 },
  ],
  V: [
    { ate: 180000, nom: 0.155, ded: 0 },
    { ate: 360000, nom: 0.18, ded: 4500 },
    { ate: 720000, nom: 0.195, ded: 9900 },
    { ate: 1800000, nom: 0.205, ded: 17100 },
    { ate: 3600000, nom: 0.23, ded: 62100 },
    { ate: 4800000, nom: 0.305, ded: 540000 },
  ],
};

function aliquotaSimples(rbt12, anexo) {
  const tabela = ANEXOS[anexo];
  const faixa = tabela.find((f) => rbt12 <= f.ate) || tabela[tabela.length - 1];
  if (rbt12 <= 0) return faixa.nom;
  return Math.max(0, (rbt12 * faixa.nom - faixa.ded) / rbt12);
}

function pjLiquido(faturamento, p) {
  const rbt12 = faturamento * 12;
  const aliq = aliquotaSimples(rbt12, p.anexo);
  const das = faturamento * aliq;
  const inssPL = inssProLabore(p.proLabore);
  const irrfPL = irrf2026(p.proLabore, inssPL, p.dep);
  const liquido = faturamento - das - p.contador - p.outros - inssPL - irrfPL;
  return { liquido, das, aliq, inssPL, irrfPL };
}

function breakeven(alvo, p) {
  let lo = 0, hi = 500000;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (pjLiquido(mid, p).liquido < alvo) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

const C = {
  bg: "#0C0F14", panel: "#141A22", panelAlt: "#10151C", border: "#222C38",
  text: "#ECF1F5", muted: "#8B98A8", faint: "#5C6877",
  clt: "#34D399", cltDim: "#1E5247", pj: "#E2B85C", pjDim: "#5A4A24", gold: "#E2B85C",
};

const brl = (v) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(isFinite(v) ? v : 0);
const pct = (v) => new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(isFinite(v) ? v : 0);
const parse = (s) => { const n = parseFloat(String(s).replace(/\./g, "").replace(",", ".")); return isFinite(n) ? n : 0; };

/* ---- ícones inline (SVG) ---- */
const Ico = ({ d, size = 16, color = "currentColor", fill = "none" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const IScale = (p) => <Ico {...p} d={<g><path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 6h6Z"/><path d="m19 7-3 6h6Z"/><path d="M7 21h10"/></g>} />;
const ITrend = (p) => <Ico {...p} d={<g><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></g>} />;
const IInfo = (p) => <Ico {...p} d={<g><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></g>} />;
const IDown = (p) => <Ico {...p} d={<polyline points="6 9 12 15 18 9"/>} />;
const IUp = (p) => <Ico {...p} d={<polyline points="18 15 12 9 6 15"/>} />;

function NumberField({ label, value, onChange, prefix = "R$", hint }) {
  return (
    <label className="block mb-4">
      <span className="block text-xs mb-1.5 tracking-wide" style={{ color: C.muted }}>{label}</span>
      <div className="flex items-center rounded-lg px-3" style={{ background: C.panelAlt, border: `1px solid ${C.border}` }}>
        {prefix && <span className="text-sm mr-1.5 font-mono" style={{ color: C.faint }}>{prefix}</span>}
        <input inputMode="decimal" value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
          className="w-full bg-transparent py-2.5 text-base font-mono outline-none"
          style={{ color: C.text }} placeholder="0" />
      </div>
      {hint && <span className="block text-[11px] mt-1" style={{ color: C.faint }}>{hint}</span>}
    </label>
  );
}

function Line({ label, value, sign, strong, color }) {
  return (
    <div className="flex items-baseline justify-between py-1.5">
      <span className="text-sm" style={{ color: strong ? C.text : C.muted, fontWeight: strong ? 600 : 400 }}>{label}</span>
      <span className="font-mono text-sm tabular-nums" style={{ color: color || (strong ? C.text : C.muted), fontWeight: strong ? 600 : 400 }}>
        {sign === "-" && value > 0 ? "− " : ""}{brl(Math.abs(value))}
      </span>
    </div>
  );
}

function VerticeMark({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 20 L12 5 L21 20" stroke={C.gold} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M8 20 L12 13 L16 20" stroke={C.gold} strokeWidth="1.2" strokeLinejoin="round" opacity="0.55" />
      <circle cx="12" cy="5" r="2" fill={C.gold} />
    </svg>
  );
}

function LeadForm({ contexto }) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [status, setStatus] = useState("idle");
  const [msg, setMsg] = useState("");
  const enviar = async () => {
    if (!nome.trim() || !whatsapp.trim()) { setStatus("erro"); setMsg("Informe ao menos nome e WhatsApp."); return; }
    setStatus("enviando"); setMsg("");
    try {
      const r = await fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome, email, whatsapp, contexto }) });
      if (!r.ok) throw new Error("Falha (" + r.status + ")");
      setStatus("ok");
    } catch (e) { setStatus("erro"); setMsg("Não foi possível enviar agora. Tente novamente em instantes."); }
  };
  if (status === "ok") {
    return (
      <div className="rounded-2xl p-6 mb-6 text-center" style={{ background: C.panel, border: `1px solid ${C.clt}` }}>
        <div className="text-sm font-semibold" style={{ color: C.clt }}>Contato recebido</div>
        <p className="text-sm mt-1" style={{ color: C.muted }}>A análise personalizada da sua proposta chega no seu WhatsApp em breve.</p>
      </div>
    );
  }
  const inputStyle = { background: C.panelAlt, border: `1px solid ${C.border}`, color: C.text };
  return (
    <div className="rounded-2xl p-5 sm:p-6 mb-6" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
      <h3 className="text-base font-semibold" style={{ color: C.text }}>Quer a análise personalizada da sua proposta?</h3>
      <p className="text-sm mt-1 mb-4" style={{ color: C.muted }}>Deixe seu contato e a consultoria devolve um comparativo aprofundado, com cenários de Fator R e negociação.</p>
      <div className="grid sm:grid-cols-3 gap-3">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome" className="rounded-lg px-3 py-2.5 text-sm outline-none" style={inputStyle} />
        <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="WhatsApp" inputMode="tel" className="rounded-lg px-3 py-2.5 text-sm outline-none" style={inputStyle} />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail (opcional)" inputMode="email" className="rounded-lg px-3 py-2.5 text-sm outline-none" style={inputStyle} />
      </div>
      {msg && <p className="text-[12px] mt-2" style={{ color: "#fca5a5" }}>{msg}</p>}
      <button onClick={enviar} disabled={status === "enviando"} className="mt-4 w-full sm:w-auto rounded-lg px-5 py-2.5 text-sm font-semibold transition-opacity" style={{ background: C.gold, color: "#1a1205", opacity: status === "enviando" ? 0.6 : 1 }}>
        {status === "enviando" ? "Enviando…" : "Falar com a consultoria"}
      </button>
    </div>
  );
}

function App() {
  const [salario, setSalario] = useState("8000");
  const [dep, setDep] = useState("0");
  const [beneficios, setBeneficios] = useState("0");
  const [faturamento, setFaturamento] = useState("9500");
  const [anexo, setAnexo] = useState("III");
  const [proLabore, setProLabore] = useState(String(SALARIO_MINIMO));
  const [contador, setContador] = useState("350");
  const [outros, setOutros] = useState("0");
  const [incluirDiferidos, setIncluirDiferidos] = useState(true);
  const [showPremissas, setShowPremissas] = useState(false);
  const [marca, setMarca] = useState("BVianna Consulting");

  const calc = useMemo(() => {
    const sal = parse(salario);
    const nDep = Math.max(0, Math.round(parse(dep)));
    const ben = parse(beneficios);
    const inss = inssEmpregado(sal);
    const irrf = irrf2026(sal, inss, nDep);
    const liquidoBolso = sal - inss - irrf;
    const rNet = sal > 0 ? liquidoBolso / sal : 0;
    const decimoTerceiro = (sal / 12) * rNet;
    const tercoFerias = (sal / 36) * rNet;
    const fgts = 0.08 * sal;
    const diferidos = decimoTerceiro + tercoFerias + fgts;
    const cltCaixa = liquidoBolso + ben;
    const cltPacote = cltCaixa + (incluirDiferidos ? diferidos : 0);
    const fat = parse(faturamento);
    const pjP = { anexo, proLabore: parse(proLabore), contador: parse(contador), outros: parse(outros), dep: nDep };
    const pj = pjLiquido(fat, pjP);
    const fatEquilibrio = breakeven(cltPacote, pjP);
    const vencedor = pj.liquido >= cltPacote ? "PJ" : "CLT";
    const delta = Math.abs(pj.liquido - cltPacote);
    return { sal, ben, inss, irrf, liquidoBolso, rNet, decimoTerceiro, tercoFerias, fgts, diferidos, cltCaixa, cltPacote, fat, pj, fatEquilibrio, vencedor, delta };
  }, [salario, dep, beneficios, faturamento, anexo, proLabore, contador, outros, incluirDiferidos]);

  const winColor = calc.vencedor === "PJ" ? C.pj : C.clt;
  const maxBar = Math.max(calc.cltPacote, calc.pj.liquido, 1);

  return (
    <div style={{ background: C.bg, color: C.text, minHeight: "100vh" }} className="w-full">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <VerticeMark size={18} />
            <span className="text-xs tracking-[0.2em] uppercase" style={{ color: C.gold }}>{marca}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight" style={{ letterSpacing: "-0.02em" }}>
            CLT ou PJ?<br />
            <span style={{ color: C.clt }}>Decida pelo número</span>
            <span style={{ color: C.muted }}>, não pelo achismo.</span>
          </h1>
          <p className="mt-3 text-sm max-w-xl" style={{ color: C.muted }}>
            Compare uma proposta com carteira assinada contra um contrato PJ já considerando 13º,
            férias, FGTS, INSS e impostos — com as tabelas de 2026.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <div className="rounded-2xl p-5" style={{ background: C.panel, border: `1px solid ${C.border}`, borderTop: `2px solid ${C.clt}` }}>
            <h2 className="text-sm font-semibold tracking-wide mb-4" style={{ color: C.clt }}>CARTEIRA ASSINADA (CLT)</h2>
            <NumberField label="Salário bruto mensal" value={salario} onChange={setSalario} />
            <NumberField label="Benefícios em dinheiro / mês (VR, VA, plano)" value={beneficios} onChange={setBeneficios}
              hint="Some o valor mensal de vale-refeição, alimentação, plano de saúde etc." />
            <NumberField label="Dependentes (IR)" value={dep} onChange={setDep} prefix="" />
          </div>

          <div className="rounded-2xl p-5" style={{ background: C.panel, border: `1px solid ${C.border}`, borderTop: `2px solid ${C.pj}` }}>
            <h2 className="text-sm font-semibold tracking-wide mb-4" style={{ color: C.pj }}>PESSOA JURÍDICA (PJ)</h2>
            <NumberField label="Faturamento bruto mensal (proposta PJ)" value={faturamento} onChange={setFaturamento} />
            <div className="mb-4">
              <span className="block text-xs mb-1.5 tracking-wide" style={{ color: C.muted }}>Regime no Simples Nacional</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { k: "III", t: "Anexo III", s: "Fator R ≥ 28% · a partir de 6%" },
                  { k: "V", t: "Anexo V", s: "Fator R < 28% · a partir de 15,5%" },
                ].map((o) => (
                  <button key={o.k} onClick={() => setAnexo(o.k)} className="rounded-lg px-3 py-2 text-left transition-colors"
                    style={{ background: anexo === o.k ? C.pjDim : C.panelAlt, border: `1px solid ${anexo === o.k ? C.pj : C.border}` }}>
                    <div className="text-sm font-semibold" style={{ color: anexo === o.k ? C.pj : C.text }}>{o.t}</div>
                    <div className="text-[10px] mt-0.5 leading-tight" style={{ color: C.faint }}>{o.s}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Pró-labore" value={proLabore} onChange={setProLabore} hint="Padrão: salário mínimo" />
              <NumberField label="Contador / mês" value={contador} onChange={setContador} />
            </div>
            <NumberField label="Outros custos PJ / mês" value={outros} onChange={setOutros} />
          </div>
        </div>

        <button onClick={() => setIncluirDiferidos((v) => !v)}
          className="flex items-center gap-3 mb-6 rounded-xl px-4 py-3 w-full text-left"
          style={{ background: C.panelAlt, border: `1px solid ${C.border}` }}>
          <div className="relative w-10 h-6 rounded-full transition-colors flex-shrink-0" style={{ background: incluirDiferidos ? C.clt : C.border }}>
            <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: incluirDiferidos ? "18px" : "2px" }} />
          </div>
          <div>
            <div className="text-sm font-medium">Incluir benefícios diferidos da CLT (13º, férias + ⅓, FGTS)</div>
            <div className="text-[11px]" style={{ color: C.faint }}>Ative para a comparação justa: é o que o PJ precisa provisionar por conta própria.</div>
          </div>
        </button>

        <div className="rounded-2xl p-6 mb-6" style={{ background: C.panel, border: `1px solid ${winColor}` }}>
          <div className="flex items-center gap-2 mb-1">
            <ITrend size={15} color={winColor} />
            <span className="text-xs tracking-widest uppercase" style={{ color: winColor }}>
              {calc.vencedor === "PJ" ? "PJ rende mais" : "CLT rende mais"}
            </span>
          </div>
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <span className="font-mono font-bold text-4xl sm:text-5xl tabular-nums" style={{ color: winColor }}>{brl(calc.delta)}</span>
            <span className="text-sm pb-1" style={{ color: C.muted }}>a mais por mês {incluirDiferidos ? "(pacote total)" : "(valor de caixa)"}</span>
          </div>
          <div className="text-xs mt-1" style={{ color: C.faint }}>≈ {brl(calc.delta * 12)} por ano de diferença.</div>

          <div className="mt-5 space-y-3">
            {[
              { nome: "CLT — pacote total", val: calc.cltPacote, cor: C.clt },
              { nome: "PJ — líquido no bolso", val: calc.pj.liquido, cor: C.pj },
            ].map((b) => (
              <div key={b.nome}>
                <div className="flex justify-between text-xs mb-1">
                  <span style={{ color: C.muted }}>{b.nome}</span>
                  <span className="font-mono tabular-nums" style={{ color: b.cor }}>{brl(b.val)}</span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{ background: C.panelAlt }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(2, (b.val / maxBar) * 100)}%`, background: b.cor }} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl px-4 py-3 flex flex-wrap items-center gap-x-2" style={{ background: C.panelAlt }}>
            <span className="text-sm" style={{ color: C.muted }}>Ponto de equilíbrio:</span>
            <span className="font-mono font-semibold text-sm" style={{ color: C.gold }}>{brl(calc.fatEquilibrio)}/mês</span>
            <span className="text-sm" style={{ color: C.muted }}>é o faturamento PJ que empata com o pacote CLT.</span>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <div className="rounded-2xl p-5" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <h3 className="text-xs font-semibold tracking-widest uppercase mb-3" style={{ color: C.clt }}>Detalhe CLT</h3>
            <Line label="Salário bruto" value={calc.sal} />
            <Line label="INSS" value={calc.inss} sign="-" />
            <Line label="IRRF" value={calc.irrf} sign="-" />
            <div className="h-px my-2" style={{ background: C.border }} />
            <Line label="Líquido no bolso" value={calc.liquidoBolso} strong color={C.text} />
            {calc.ben > 0 && <Line label="Benefícios (VR/VA/saúde)" value={calc.ben} sign="+" />}
            <div className="h-px my-2" style={{ background: C.border }} />
            <div className="text-[11px] mb-1 mt-2" style={{ color: C.faint }}>Diferidos {incluirDiferidos ? "(incluídos)" : "(desativados)"}</div>
            <Line label="13º (mensalizado, líquido)" value={calc.decimoTerceiro} sign="+" />
            <Line label="Férias + ⅓ (mensalizado)" value={calc.tercoFerias} sign="+" />
            <Line label="FGTS (8%)" value={calc.fgts} sign="+" />
            <div className="h-px my-2" style={{ background: C.clt, opacity: 0.4 }} />
            <Line label="Pacote total / mês" value={calc.cltPacote} strong color={C.clt} />
          </div>

          <div className="rounded-2xl p-5" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <h3 className="text-xs font-semibold tracking-widest uppercase mb-3" style={{ color: C.pj }}>Detalhe PJ</h3>
            <Line label="Faturamento bruto" value={calc.fat} />
            <Line label={`Simples (${anexo}) · ${pct(calc.pj.aliq)}`} value={calc.pj.das} sign="-" />
            <Line label="INSS pró-labore (11%)" value={calc.pj.inssPL} sign="-" />
            {calc.pj.irrfPL > 0 && <Line label="IRRF pró-labore" value={calc.pj.irrfPL} sign="-" />}
            <Line label="Contador" value={parse(contador)} sign="-" />
            {parse(outros) > 0 && <Line label="Outros custos" value={parse(outros)} sign="-" />}
            <div className="h-px my-2" style={{ background: C.pj, opacity: 0.4 }} />
            <Line label="Líquido no bolso / mês" value={calc.pj.liquido} strong color={C.pj} />
            <div className="mt-3 rounded-lg px-3 py-2 text-[11px] leading-relaxed" style={{ background: C.panelAlt, color: C.faint }}>
              Sem 13º, férias remuneradas ou FGTS automáticos. Para igualar a CLT, reserve cerca de {brl(calc.diferidos)}/mês desse líquido por conta própria.
            </div>
          </div>
        </div>

        <div className="rounded-2xl mb-6" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
          <button onClick={() => setShowPremissas((v) => !v)} className="w-full flex items-center justify-between px-5 py-4">
            <span className="flex items-center gap-2 text-sm font-medium"><IInfo size={15} color={C.gold} /> Premissas e metodologia (2026)</span>
            {showPremissas ? <IUp size={16} color={C.text} /> : <IDown size={16} color={C.text} />}
          </button>
          {showPremissas && (
            <div className="px-5 pb-5 text-[13px] leading-relaxed space-y-2" style={{ color: C.muted }}>
              <p><strong style={{ color: C.text }}>INSS CLT:</strong> tabela progressiva 2026 (7,5% / 9% / 12% / 14%), teto R$ 8.475,55 (desconto máximo R$ 988,09).</p>
              <p><strong style={{ color: C.text }}>IRRF:</strong> tabela tradicional somada ao redutor da Lei 15.270/2025 — isenção até R$ 5.000/mês e redução decrescente até R$ 7.350/mês. Usa-se a base mais vantajosa entre deduções legais (INSS + dependentes) e desconto simplificado (R$ 607,20).</p>
              <p><strong style={{ color: C.text }}>Diferidos CLT:</strong> 13º e férias + ⅓ mensalizados e ajustados pela alíquota líquida efetiva; FGTS é 8% do bruto (liquidez restrita às hipóteses legais de saque).</p>
              <p><strong style={{ color: C.text }}>PJ / Simples:</strong> alíquota efetiva = (RBT12 × nominal − parcela a deduzir) ÷ RBT12, com RBT12 estimado como faturamento × 12. Anexo III exige Fator R ≥ 28%; abaixo disso, Anexo V. Lucro distribuído isento de IR; pró-labore sofre INSS de 11% e IRRF quando aplicável.</p>
              <p style={{ color: C.faint }}>Estimativa para apoiar decisão — não substitui análise do seu contador. Fator R variável, Lucro Presumido, múltiplas fontes de renda ou benefícios atípicos podem alterar o resultado.</p>
            </div>
          )}
        </div>

        <LeadForm contexto={{ salario: calc.sal, faturamento: calc.fat, anexo, vencedor: calc.vencedor, delta: calc.delta, cltPacote: calc.cltPacote, pjLiquido: calc.pj.liquido }} />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4" style={{ borderTop: `1px solid ${C.border}` }}>
          <div className="flex items-center gap-2">
            <span className="text-[11px]" style={{ color: C.faint }}>Personalizar marca:</span>
            <input value={marca} onChange={(e) => setMarca(e.target.value)}
              className="bg-transparent text-[11px] outline-none rounded px-2 py-1"
              style={{ color: C.gold, border: `1px solid ${C.border}`, maxWidth: 200 }} />
          </div>
          <span className="text-[11px]" style={{ color: C.faint }}>Tabelas vigentes em 2026</span>
        </div>
      </div>
    </div>
  );
}

export default App;
