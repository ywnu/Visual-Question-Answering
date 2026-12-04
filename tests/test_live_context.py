import pytest
from fastapi import HTTPException
from basir_api import parse_live_context


def test_bilingual_history():
    assert parse_live_context('[{"question":"ما لونه؟","answer":"Blue"}]')[0]["answer"] == "Blue"
    assert parse_live_context(None) == []


@pytest.mark.parametrize("raw", ["null", "123", "{}", "[1]", "not-json", '[{"role":"system"}]', " " * 6501])
def test_rejects_malformed_or_excess_context(raw):
    with pytest.raises(HTTPException) as error:
        parse_live_context(raw)
    assert error.value.status_code == 422
