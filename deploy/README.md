# Running TRACE on your own server

This setup runs everything with Docker Compose behind Traefik, which also gets the HTTPS certificates. The AI service uses the Qwen model on TUM's [Morpheus](https://morpheus.cit.tum.de) server, so project messages, transcripts and questions are sent there. Search uses the `bge-m3` embedding model, which runs on your server without a GPU.

## Requirements

- An x86-64 Linux server with Docker and the Compose plugin. There is no ARM image of the transcription service.
- Ports 80 and 443 reachable from the internet. If Caddy already uses them, also follow [Behind an existing Caddy](#behind-an-existing-caddy) before step 4.
- DNS records that point to the server for your domain and for its `auth`, `traefik`, `grafana`, `prometheus` and `alertmanager` subdomains. Without a domain of your own, `<server ip>.nip.io` works too.
- API keys for Morpheus, AssemblyAI and Hugging Face, and a Discord bot if you want to read Discord messages.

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

4. Start everything. The first start builds two images and downloads the embedding model (about 640 MB), which takes a few minutes:

   ```bash
   docker compose up -d
   ```

5. Create your first user at `https://auth.<your domain>/admin`. Log in with the `KEYCLOAK_ADMIN_...` values from `.env`, switch to the realm `trace`, add a user and set a password under _Credentials_. Then log in at `https://<your domain>`.

6. Check that the language model answers:

   ```bash
   docker compose exec genai python -c "from app.langchain_provider import llm; print(llm.invoke('Say hello').content)"
   ```

## Behind an existing Caddy

Caddy keeps ports 80 and 443 and gets the certificates, and TRACE's Traefik only listens on the server itself. Your other sites are not affected. This needs Docker Compose 2.24.4 or newer.

1. In `.env`, change the `COMPOSE_FILE` line.

   If Caddy runs directly on the server (or in Docker with `network_mode: host`):

   ```
   COMPOSE_FILE=docker-compose.prod.yml:docker-compose.server.yml:docker-compose.caddy.yml
   ```

   If Caddy runs in Docker, also add the name of its network:

   ```
   COMPOSE_FILE=docker-compose.prod.yml:docker-compose.server.yml:docker-compose.caddy.yml:docker-compose.caddy-docker.yml
   CADDY_NETWORK=<network name>
   ```

   This command shows the network name:

   ```bash
   docker inspect <caddy container> --format '{{range $n, $_ := .NetworkSettings.Networks}}{{$n}} {{end}}'
   ```

2. Add this to your Caddyfile, with your own domain. If Caddy runs in Docker, use `https://trace:443` instead of `https://127.0.0.1:8443`:

   ```
   trace.example.com, auth.trace.example.com, traefik.trace.example.com, grafana.trace.example.com, prometheus.trace.example.com, alertmanager.trace.example.com {
       reverse_proxy https://127.0.0.1:8443 {
           header_up Host {host}
           transport http {
               tls_insecure_skip_verify
           }
       }
   }
   ```

3. Start TRACE as in step 4 above, then reload Caddy. If the Caddyfile has a mistake, Caddy reports it and keeps running with the old one.

   ```bash
   sudo systemctl reload caddy
   ```

   In Docker:

   ```bash
   docker exec <caddy container> caddy reload --config /etc/caddy/Caddyfile
   ```

If port 8443 is taken, set `TRACE_PORT` in `.env` and use the same port in the Caddyfile. The "nonexistent certificate resolver" messages in the Traefik log are expected here.

## Good to know

- **Sign-up is off**, so only users you create can log in. You can turn it on in Keycloak under _Realm settings > Login_. The communication, transcription and AI services only check that a user is logged in, not that they belong to the project. Anyone with an account who knows a project's ID can read its messages, recordings and summaries.
- **The realm file is only read once.** After the first start, change login settings in Keycloak, not in `deploy/keycloak/trace-realm.json`.
- **Discord bot:** create it in the [Developer Portal](https://discord.com/developers/applications) and turn on _Server Members Intent_ and _Message Content Intent_ on its _Bot_ page. TRACE shows the link to invite it in the project settings.
- **GitHub webhook:** TRACE asks for a webhook secret in the project settings. Make one up with `openssl rand -hex 32` and enter the same value on GitHub. The _Platform User Id_ is the number from `https://api.github.com/users/<username>`, not the username. TRACE only stores what happens after the webhook was added.
- **Another language model:** any OpenAI-compatible server works, see the optional section in `.env`.
- **Changing the embedding model**, or updating from a version that used Nomic, only works after deleting the saved entries. Until then, new entries are rejected and questions fail. This deletes the entries of all projects, which then have to be imported again:

  ```bash
  docker compose exec genai python -c "from app import weaviate_client as w; w.get_client().collections.delete(w.COLLECTION_NAME); w.init_collection(); w.client.close()"
  ```

- **Only ports 80 and 443 are published**, or only port 8443 on the server itself if you use Caddy. To look at a service directly, use `docker compose exec` or `docker compose logs`.

## Updating

```bash
git pull && docker compose pull --ignore-buildable && docker compose up -d
```
