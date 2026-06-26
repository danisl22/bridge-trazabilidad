/**
 * BRIDGE HEDERA - Microservicio puente
 * --------------------------------------
 * Google Apps Script no puede usar el SDK de Hedera directamente,
 * así que este pequeño servidor Node.js actúa de intermediario:
 *
 *   Google Sheets --HTTP--> este bridge --SDK Hedera--> Hedera HCS
 *
 * Despliegue recomendado para MVP: Render.com / Railway.app (gratis, HTTPS automático)
 *
 * Instalación:
 *   npm install express @hashgraph/sdk dotenv
 *
 * Variables de entorno (.env):
 *   HEDERA_OPERATOR_ID=0.0.123456
 *   HEDERA_OPERATOR_KEY=302e0201...   (private key DER)
 *   PORT=3000
 */

require("dotenv").config();
const express = require("express");
const {
  Client,
  TopicMessageSubmitTransaction,
  PrivateKey,
} = require("@hashgraph/sdk");

const app = express();
app.use(express.json());

const operatorId = process.env.HEDERA_OPERATOR_ID;
const operatorKey = PrivateKey.fromString(process.env.HEDERA_OPERATOR_KEY);

// Cliente Hedera (cambia a Client.forMainnet() cuando salgan de pruebas)
const client = Client.forTestnet();
client.setOperator(operatorId, operatorKey);

/**
 * POST /publicar
 * body: { idLote, hash, topicId }
 * Publica el hash del lote como mensaje en un Topic de Hedera Consensus Service.
 */
app.post("/publicar", async (req, res) => {
  try {
    const { idLote, hash, topicId } = req.body;

    if (!idLote || !hash || !topicId) {
      return res.status(400).json({ error: "Faltan campos: idLote, hash o topicId" });
    }

    const mensaje = JSON.stringify({ idLote, hash, ts: new Date().toISOString() });

    const tx = await new TopicMessageSubmitTransaction()
      .setTopicId(topicId)
      .setMessage(mensaje)
      .execute(client);

    const receipt = await tx.getReceipt(client);
    const record = await tx.getRecord(client);

    res.json({
      status: receipt.status.toString(),
      transactionId: tx.transactionId.toString(),
      consensusTimestamp: record.consensusTimestamp.toString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /health - para verificar que el bridge está vivo
 */
app.get("/health", (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Bridge Hedera escuchando en puerto ${PORT}`));
