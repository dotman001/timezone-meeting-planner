# Deployment & Telegram Integration

## 1. Deployment to Netlify / Vercel
This app is built using **Vite + React + Tailwind CSS**.

### Vercel
1. Push this code to a GitHub repository.
2. Go to [Vercel](https://vercel.com) and import the repository.
3. Vercel will automatically detect the Vite project.
4. Set the **Build Command** to `npm run build` and **Output Directory** to `dist`.
5. Click **Deploy**.

### Netlify
1. Push this code to a GitHub repository.
2. Go to [Netlify](https://netlify.com) and click **Add new site** > **Import an existing project**.
3. Select your repository.
4. Set the **Build Command** to `npm run build` and **Publish directory** to `dist`.
5. Click **Deploy site**.

---

## 2. Telegram Mini App Integration
To make this app work inside Telegram:

1. Open Telegram and search for [@BotFather](https://t.me/botfather).
2. Create a new bot using `/newbot`.
3. Send `/newapp` to create a Mini App.
4. Select your bot.
5. Provide a title and description.
6. When asked for the **Web App URL**, enter your deployed URL (from Vercel/Netlify).
7. BotFather will give you a link like `t.me/yourbot/appname`.

---

## 3. Monetization (Monetag)
To add ads:
1. Sign up at [Monetag](https://monetag.com).
2. Create a new "In-Page Push", "Vignette", or "Popunder" zone.
3. Copy the script code provided by Monetag.
4. Paste it into `index.html` inside the `<head>` tag (look for the placeholder).
5. The app already has a refined "Sponsored" section in `App.tsx` and a "Pro" button that can be linked to a **Monetag Smartlink**.

### Tier 1 Traffic Optimization Tips (US, UK, CA, EU)
*   **Smartlinks**: Use Smartlinks for the "Unlock Pro" and "Explore Premium Tools" buttons. These automatically redirect Tier 1 users to high-payout offers.
*   **Vignette Ads**: These perform exceptionally well on mobile and Telegram Mini Apps as they appear during navigation.
*   **Clean UX**: High-quality users in Tier 1 regions are sensitive to intrusive ads. The current implementation uses "Native" style ads which blend into the SaaS aesthetic, increasing CTR without annoying users.
*   **Popunders**: Ensure your Popunder frequency is set to 1/24h to maintain a good user experience while maximizing revenue.
