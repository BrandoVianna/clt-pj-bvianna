// Função serverless (Vercel) — recebe o lead da calculadora e encaminha ao n8n.
// A URL do webhook fica em variável de ambiente (N8N_WEBHOOK_URL), nunca exposta no cliente.
//
// Payload enviado ao n8n:
// {
//   nome, email, whatsapp,
//   contexto: { salario, faturamento, anexo, vencedor, delta, cltPacote, pjLiquido },
//   origem: "calculadora-clt-pj",
//   recebidoEm: "<ISO timestamp>"
// }

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  const webhook = process.env.N8N_WEBHOOK_URL;
  if (!webhook) {
    return res.status(500).json({ error: "N8N_WEBHOOK_URL não configurada no ambiente." });
  }

  try {
    const { nome, email, whatsapp, contexto } = req.body || {};
    if (!nome || !whatsapp) {
      return res.status(400).json({ error: "Nome e WhatsApp são obrigatórios." });
    }

    const resp = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome,
        email: email || "",
        whatsapp,
        contexto: contexto || {},
        origem: "calculadora-clt-pj",
        recebidoEm: new Date().toISOString(),
      }),
    });

    if (!resp.ok) {
      return res.status(502).json({ error: "n8n respondeu " + resp.status });
    }

    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ error: e.message || "Falha ao encaminhar o lead." });
  }
}
