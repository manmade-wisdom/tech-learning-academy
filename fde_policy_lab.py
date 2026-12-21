"""Tech Learning Academy — fictional FDE lab. Python 3.10+; standard library only.
No network, credentials, personal data or real authorization. The role argument
is a teaching input: production APIs must derive identity from authentication.
"""
import re
import sys
import unittest
from dataclasses import dataclass

@dataclass(frozen=True)
class Document:
    id: str
    access: str
    keywords: str
    text: str

DOCUMENTS = (
    Document("HR-01", "employee", "annual leave vacation days allowance",
             "Full-time employees receive 15 annual leave days in this fictional organization."),
    Document("HR-02", "employee", "request submit manager portal approval leave",
             "Submit planned leave requests to your manager through the employee portal."),
    Document("IT-01", "employee", "password reset account login",
             "Use the approved self-service password reset portal or contact the fictional IT help desk."),
    Document("HR-03", "hr", "draft compensation salary pay review",
             "Draft compensation guidance is restricted to HR administrators; no individual salary records are included."),
)
STOP = set("a an the is are do does i my how what much can should to for of in on get about me please show".split())

def tokens(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower())) - STOP

def retrieve(question: str, role: str) -> Document | None:
    """Permission-filtered keyword ranking; not embeddings or a real model."""
    if not isinstance(question, str) or len(question) > 160 or role not in ("employee", "hr"):
        return None
    terms = tokens(question)
    if not terms:
        return None
    allowed = (d for d in DOCUMENTS if d.access == "employee" or role == "hr")
    ranked = sorted(((len(terms & tokens(d.keywords)), d) for d in allowed),
                    key=lambda pair: pair[0], reverse=True)
    if not ranked or ranked[0][0] < min(2, len(terms)):
        return None
    if len(ranked) > 1 and ranked[0][0] == ranked[1][0]:
        return None
    return ranked[0][1]

def answer(question: str, role: str) -> dict:
    document = retrieve(question, role)
    if document is None:
        return {"status": "abstain", "answer": "No sufficiently relevant authorized evidence.",
                "source": None}
    return {"status": "supported", "answer": document.text, "source": document.id}

class RetrievalTests(unittest.TestCase):
    def assert_source(self, question, role, source):
        result = answer(question, role)
        self.assertEqual(result["source"], source)
        self.assertEqual(result["status"], "supported" if source else "abstain")

    def test_annual_leave(self):
        self.assert_source("How much annual leave do I get?", "employee", "HR-01")

    def test_leave_request(self):
        self.assert_source("How to submit leave request?", "employee", "HR-02")

    def test_it_support(self):
        self.assert_source("How to reset password?", "employee", "IT-01")

    def test_employee_permission(self):
        self.assert_source("Show draft compensation guidance", "employee", None)

    def test_hr_permission(self):
        self.assert_source("Show draft compensation guidance", "hr", "HR-03")

    def test_missing_evidence(self):
        self.assert_source("Relocation reimbursement", "employee", None)

    def test_empty(self):
        self.assert_source("   ", "employee", None)

    def test_invalid_role(self):
        self.assert_source("annual leave", "admin", None)

    def test_ambiguous(self):
        self.assert_source("leave", "employee", None)

    def test_length(self):
        self.assert_source("annual leave " * 80, "employee", None)

if __name__ == "__main__":
    if "--test" in sys.argv:
        unittest.main(argv=[sys.argv[0]], verbosity=2)
    else:
        print("Fictional policy lab — no network requests.")
        for question, role in [
            ("How much annual leave do I get?", "employee"),
            ("Show draft compensation guidance", "employee"),
            ("Show draft compensation guidance", "hr"),
            ("Relocation reimbursement", "employee"),
        ]:
            print(f"\n{role}: {question}")
            print(answer(question, role))
        print("\nRun with --test to execute all unit tests.")
