# Put the app online

## Free: Render

`render.yaml` describes the service. In Render, choose **New > Blueprint**, pick the repository and paste the three values from `.env` when asked. Do not add a payment method: without one Render pauses the app at its limits instead of charging.

- The app sleeps after 15 minutes without visitors. The next visit takes about a minute, so open it shortly before a presentation.
- The AI limits (100 chat answers, 50 drafts or questions, 20 per visitor in ten minutes) start over when the app has slept.
- Files saved on the server are lost when it sleeps, so the daily funding check runs only on your own computer. Push the updated `src/imported.js` to publish it.

# Paid: AWS

One Ubuntu server on AWS Lightsail runs the whole app: the pages, the application drafts, the questions and Fjälla. It is open to anyone with the link.

## 1. Create the server (in the AWS console, once)

1. Sign in, open **Lightsail** and choose **Create instance**. Region: **Stockholm (eu-north-1)**.
2. Platform **Linux/Unix**, blueprint **OS Only**, **Ubuntu 24.04 LTS**.
3. Choose a plan with **1 GB memory** and a public IPv4 address. The price is shown there. Create it.
4. Under **Networking**: create a **static IP** and attach it to the server. Then add the firewall rule **HTTPS (443)**. Keep HTTP (80) and SSH (22).
5. Under **Account > SSH keys**: download the default key for Stockholm.

## 2. Deploy (on this computer)

    bash deploy/deploy.sh <static IP> <key file>

It ends with the web address, such as `https://1-2-3-4.sslip.io`. For your own domain, point it to the static IP first and add it at the end of the command. Run the same command again to publish a new version.

## Good to know

- The team key goes to the server over SSH and is stored where only the administrator can read it. The browser never sees it.
- AI limits: 200 chat answers and 100 drafts or questions per day in total, and 20 per visitor in ten minutes. Change them in `setup.sh`.
- The page for reviewing catalogue updates is not public. To open it, run the line below and go to http://localhost:4173/review.html. Stop `npm start` first.

      ssh -i <key file> -L 4173:localhost:4173 ubuntu@<static IP>

- Lightsail charges for the server until you delete it, also when it is stopped. Delete the static IP too.
