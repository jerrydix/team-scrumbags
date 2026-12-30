import os

# app.langchain_provider looks for a running Ollama on import unless this is set
os.environ["OPENAI_BASE_URL"] = "http://127.0.0.1:1"
os.environ["OPENAI_API_KEY"] = "test-key"
