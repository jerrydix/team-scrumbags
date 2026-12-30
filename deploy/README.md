# Running TRACE on your own server

This setup runs everything with Docker Compose behind Traefik, which also gets the HTTPS certificates. The AI service uses the Qwen model on TUM's [Morpheus](https://morpheus.cit.tum.de) server, so project messages, transcripts and questions are sent there.

## Requirements

- An x86-64 Linux server with Docker and the Compose plugin. There is no ARM image of the transcription service.
- Ports 80 and 443 reachable from the internet.
- DNS records that point to the server for your domain and for its `auth`, `traefik`, `grafana`, `prometheus` and `alertmanager` subdomains. Without a domain of your own, `<server ip>.nip.io` works too.
- API keys for Morpheus, Nomic, AssemblyAI and Hugging Face, and a Discord bot if you want to read Discord messages.

## Setup

Run these commands in the root folder of the repository on the server.

1. Create the settings file and fill in the first section:

   ```bash
   cp .env.prod.template .env
   ```

2. Generate the hash for `TRAEFIK_PASSWORD_HASH`. Keep the single quotes in `.env`, otherwise the value ends up empty:

   ```bash
   openssl passwd -apr1
   ```

3. Replace every `CHANGE_ME` with a random value:

   ```bash
   while grep -q '=CHANGE_ME$' .env; do sed -i "0,/=CHANGE_ME$/s//=$(openssl rand -hex 24)/" .env; done
   ```

4. Start everything. The first start builds two images, which takes a few minutes:

   ```bash
   docker compose up -d
   ```

5. Create your first user at `https://auth.<your domain>/admin`. Log in with the `KEYCLOAK_ADMIN_...` values from `.env`, switch to the realm `trace`, add a user and set a password under _Credentials_. Then log in at `https://<your domain>`.

6. Check that the language model answers:

   ```bash
   docker compose exec genai python -c "from app.langchain_provider import llm; print(llm.invoke('Say hello').content)"
   ```

## Good to know

- **Sign-up is off**, so only users you create can log in. You can turn it on in Keycloak under _Realm settings > Login_. The communication, transcription and AI services only check that a user is logged in, not that they belong to the project. Anyone with an account who knows a project's ID can read its messages, recordings and summaries.
- **The realm file is only read once.** After the first start, change login settings in Keycloak, not in `deploy/keycloak/trace-realm.json`.
- **Another language model:** any OpenAI-compatible server works, see the optional section in `.env`.
- **Only ports 80 and 443 are published.** To look at a service directly, use `docker compose exec` or `docker compose logs`.

## Updating

```bash
git pull && docker compose pull --ignore-buildable && docker compose up -d
```
