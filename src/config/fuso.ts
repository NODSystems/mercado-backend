// Fuso horário do sistema. Precisa ser o PRIMEIRO import do servidor:
// datas de vendas, "hoje" e expiração de sessões usam o horário de
// Brasília mesmo quando a hospedagem roda em UTC (Vercel, Render...).
process.env.TZ = process.env.FUSO_HORARIO || "America/Sao_Paulo";

export {};
