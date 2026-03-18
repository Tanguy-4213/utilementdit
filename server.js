const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const nodemailer = require('nodemailer');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Mailer ───────────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// ── Page principale ──────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Route paiement ───────────────────────────────────────────────────
app.post('/api/checkout', async (req, res) => {
  try {
    const { paymentMethodId, customer } = req.body;

    const paymentIntent = await stripe.paymentIntents.create({
      amount: 1499, // 14,99€ en centimes
      currency: 'eur',
      payment_method: paymentMethodId,
      confirm: true,
      return_url: process.env.SITE_URL || 'http://localhost:3000',
      description: 'Hub USB-C 8 en 1 — Utilementdit',
      metadata: {
        nom: customer.firstName + ' ' + customer.lastName,
        email: customer.email,
        telephone: customer.phone,
        adresse: customer.address + ', ' + customer.zip + ' ' + customer.city + ', ' + customer.country,
      }
    });

    // ── Email au CLIENT ──────────────────────────────────────────────
    await transporter.sendMail({
      from: '"Utilementdit" <' + process.env.EMAIL_USER + '>',
      to: customer.email,
      subject: '✅ Commande confirmée — Hub USB-C 8 en 1',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#f9f9f9;padding:32px;border-radius:12px">
          <h1 style="color:#0a0a0a;font-size:24px">Merci ${customer.firstName} ! 🎉</h1>
          <p style="color:#555;font-size:16px">Votre commande a bien été reçue et le paiement confirmé.</p>
          <div style="background:#fff;border-radius:8px;padding:20px;margin:20px 0;border:1px solid #e5e5e5">
            <p style="margin:0 0 8px"><strong>Produit :</strong> Hub USB-C 8 en 1</p>
            <p style="margin:0 0 8px"><strong>Total payé :</strong> 14,99€</p>
            <p style="margin:0 0 8px"><strong>Livraison à :</strong><br>${customer.address}, ${customer.zip} ${customer.city}, ${customer.country}</p>
          </div>
          <p style="color:#555">Vous recevrez votre numéro de suivi sous <strong>48h</strong>.</p>
          <p style="color:#888;font-size:14px;margin-top:24px">— L'équipe Utilementdit</p>
        </div>
      `
    });

    // ── Email au VENDEUR (toi) ───────────────────────────────────────
    await transporter.sendMail({
      from: '"Utilementdit Commandes" <' + process.env.EMAIL_USER + '>',
      to: process.env.EMAIL_USER,
      subject: '🛍️ NOUVELLE COMMANDE — ' + customer.firstName + ' ' + customer.lastName,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#fff3cd;padding:32px;border-radius:12px">
          <h1 style="color:#856404;font-size:24px">💰 Nouvelle commande reçue !</h1>
          <div style="background:#fff;border-radius:8px;padding:20px;margin:20px 0;border:1px solid #e5e5e5">
            <p style="margin:0 0 8px"><strong>👤 Client :</strong> ${customer.firstName} ${customer.lastName}</p>
            <p style="margin:0 0 8px"><strong>📧 Email :</strong> ${customer.email}</p>
            <p style="margin:0 0 8px"><strong>📱 Téléphone :</strong> ${customer.phone}</p>
            <p style="margin:0 0 8px"><strong>📦 Adresse de livraison :</strong><br>${customer.address}<br>${customer.zip} ${customer.city}<br>${customer.country}</p>
            <p style="margin:0;padding-top:12px;border-top:1px solid #eee"><strong>💶 Montant encaissé :</strong> 14,99€</p>
          </div>
          <div style="background:#d4edda;border-radius:8px;padding:16px;border:1px solid #c3e6cb">
            <p style="margin:0;color:#155724;font-weight:bold">➡️ ACTION REQUISE : Commander sur AliExpress maintenant !</p>
            <p style="margin:8px 0 0;color:#155724;font-size:14px">Copie l'adresse ci-dessus et commande le hub USB-C sur AliExpress en livraison directe chez le client.</p>
          </div>
        </div>
      `
    });

    if (paymentIntent.status === 'requires_action') {
      return res.json({ requiresAction: true, clientSecret: paymentIntent.client_secret });
    }

    res.json({ success: true, id: paymentIntent.id });

  } catch (err) {
    console.error('Erreur paiement:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── Démarrage ────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('✅ Utilementdit démarré sur le port ' + PORT);
});
