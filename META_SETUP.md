# InboxBondhu — Meta App Setup Guide (Facebook / Instagram / WhatsApp)

Asol-vabe page connect korte ei setup ekbar-i korte hoy। App ID/Secret kokhono
chat-e, code-e ba GitHub-e bosaben na — sudhu Render-err env var-e।

## 1. Meta app banan

1. https://developers.facebook.com -e jan — Facebook account diye login korun।
2. **My Apps → Create App** → Use case: **Other** → App type: **Business** → naam din
   (jemon `InboxBondhu`) → Create।
3. App dashboard-e **App ID** ar **App secret** paben (Settings → Basic) — egulo
   Render env var-e lagbe। Secret kauke diben na।

## 2. Messenger product jog korun

1. App dashboard-e **Add Product** → **Messenger** → Set up।
2. Messenger → Settings → **Webhooks** → **Add Callback URL**:
   - Callback URL: `https://inboxbondhu.onrender.com/webhook/facebook`
     (nijer Render host hole seta bosan)
   - Verify token: apnar nijer ekta gopon token banan (jemon `ib_verify_...`) —
     ei eki token Render env var `FACEBOOK_VERIFY_TOKEN`-e bosate hobe।
   - **Verify and Save** chap din — server thik thakle Meta "verified" dekhabe।
3. **Subscribe** korun: `messages` ar `messaging_postbacks` tick din।
4. **Instagram**-er jonno: Webhooks-e **Instagram** object-eo **messages**
   subscribe korun (na korle IG DM asbe na)।

## 3. Render env var bosan

Render dashboard → inboxbondhu service → Environment:

| Env var | Kotha theke |
|---|---|
| `FACEBOOK_APP_ID` | Meta app → Settings → Basic → App ID |
| `FACEBOOK_APP_SECRET` | Meta app → Settings → Basic → App secret (Show) |
| `FACEBOOK_VERIFY_TOKEN` | Apni step 2-e ja banalen |
| `FACEBOOK_API_VERSION` | (optional) `v21.0` — na dile default v21.0 |

Tarpor **Manual Deploy → Deploy latest commit** (redeploy) korun।

## 4. Page connect korun

1. InboxBondhu dashboard → **Channels** → **+ চ্যানেল যোগ করুন** →
   **Facebook পেজ → কানেক্ট করুন** → **Facebook diye connect korun**।
2. Facebook login → page beche nin → permission din (message pora + uttor)।
3. Page connect hole Channels-e page-er naam + **Real connect** badge dekhabe,
   ar Instagram Business account thakle `@username`-o dekhabe।
4. Test korun: page-er Messenger-e "sharee lagbe" likhun — AI card pathabe,
   order nibe, bill dibe।

## 5. WhatsApp (alada setup)

WhatsApp-err jonno aro kichu lage — Meta app-e **WhatsApp** product + WABA:

1. https://business.facebook.com -e **WhatsApp Business Account (WABA)** banan।
2. Ekta phone number WABA-te jog korun ar Meta-r approval nin।
3. Meta app-e **WhatsApp** product jog korun।
4. WhatsApp → API Setup → **Webhook**: Callback URL
   `https://inboxbondhu.onrender.com/webhook/whatsapp`, Verify token eki
   (ba alada `WHATSAPP_VERIFY_TOKEN`)।
5. Render env var: `WHATSAPP_TOKEN` (permanent access token — Meta app →
   WhatsApp → API Setup → Temporary token-er bodle permanent token banan),
   `WHATSAPP_PHONE_NUMBER_ID` (API Setup-e dekhabe)।
6. Redeploy korun — Channels-e WhatsApp row "Connected" dekhabe।

**Khoroch:** Meta WhatsApp message-e per-conversation charge kore (template +
utility conversation-er alada rate) — tai WhatsApp-er khoroch Billing-e alada
dekhano hobe। Messenger/Instagram-er message-e Meta kono charge ney na।

## 6. Website chat (kono Meta setup lage na)

Dashboard → **Website Chat** → **Set up website chat** → **Go live** chap din —
tarpor embed code-ta copy kore apnar website-er `</body>`-err age bosan:

```html
<script src="https://inboxbondhu.onrender.com/widget.js" data-shop="Apnar Shop"></script>
```

Visitor likhle AI uttor dibe, order-o nibe — chat-ta Inbox-e jomte thakbe।

## Troubleshooting

- **"Meta app setup kora hoy ni"** — Render env var bosano hoy ni ba redeploy
  hoy ni। Env var check kore redeploy korun।
- **Webhook verify fail** — Callback URL thik ache kina ar Verify token
  env var-er sathe milche kina check korun।
- **Message asche na** — page-ta subscribe ache kina check korun
  (Channels-e disconnect kore abar connect korun), ar page-er admin diye login
  korechen kina dekhun।
- **App Review:** nijer page-er jonno (development mode) kono review lage na।
  Onno user-der page connect korate hole Meta-r App Review lagbe
  (`pages_messaging` permission-er jonno) — eta porer step, admin panel-er somoy।
