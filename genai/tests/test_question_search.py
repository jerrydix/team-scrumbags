import hashlib
import time
from uuid import uuid4

import pytest
from langchain_core.embeddings import Embeddings
from langchain_core.language_models.fake_chat_models import FakeListChatModel

from app import langchain_provider, weaviate_client


class WordCountEmbeddings(Embeddings):
    def __init__(self):
        self.embedded = []

    def _embed(self, text):
        self.embedded.append(text)
        vector = [0.0] * 256
        for word in text.lower().replace("'", " ").split():
            vector[int(hashlib.md5(word.encode()).hexdigest(), 16) % 256] += 1
        return vector

    def embed_documents(self, texts):
        return [self._embed(text) for text in texts]

    def embed_query(self, text):
        return self._embed(text)


@pytest.fixture
def embeddings(monkeypatch):
    weaviate_client.client.collections.delete(weaviate_client.COLLECTION_NAME)
    weaviate_client.init_collection()
    fake = WordCountEmbeddings()
    monkeypatch.setattr(weaviate_client, "get_embeddings", lambda: fake)
    monkeypatch.setattr(langchain_provider, "llm", FakeListChatModel(responses=["answer"]))
    yield fake
    weaviate_client.client.collections.delete(weaviate_client.COLLECTION_NAME)


def store(project_id, message):
    weaviate_client.store_entry({
        "metadata": {"projectId": project_id, "timestamp": int(time.time() * 1000) - 1000,
                     "user": str(uuid4()), "type": "commit"},
        "content": {"message": message},
    })


@pytest.mark.asyncio(loop_scope="session")
async def test_question_searches_stored_entries_of_its_project(embeddings):
    project, other_project = str(uuid4()), str(uuid4())
    for i in range(10):
        store(project, f"routine work {i}")
    store(project, "fixed the login button")
    store(other_project, "fixed the login button of another team")
    embeddings.embedded.clear()

    response = await langchain_provider.answer_question(project, "Who fixed the login button?")

    sources = response["source_documents"]
    assert "fixed the login button" in sources[0].page_content
    assert {str(source.metadata["projectId"]) for source in sources} == {project}
    assert embeddings.embedded == ["Who fixed the login button?"]
    assert list(weaviate_client.client.collections.list_all()) == [weaviate_client.COLLECTION_NAME]


@pytest.mark.asyncio(loop_scope="session")
async def test_question_without_entries(embeddings):
    response = await langchain_provider.answer_question(str(uuid4()), "Anything new?")

    assert response == {"result": "No entries found for the given parameters."}
    assert embeddings.embedded == []


def test_long_text_is_shortened_only_for_the_embedding(embeddings, monkeypatch):
    monkeypatch.setattr(weaviate_client, "EMBEDDINGS_BASE_URL", "http://embeddings")
    project = str(uuid4())

    store(project, "word " * 5000)

    assert len(embeddings.embedded[0]) == weaviate_client.MAX_EMBEDDED_CHARS
    assert len(weaviate_client.get_entries(project, -1, -1)[0].properties["content"]) > 25000
