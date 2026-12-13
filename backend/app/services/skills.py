from __future__ import annotations

import re
from dataclasses import dataclass

from app.schemas.market_brief import SkillMetric
from app.schemas.request import NormalizedJobPosting


@dataclass(frozen=True)
class SkillSpec:
    canonical: str
    category: str
    pattern: re.Pattern[str]
    aliases: tuple[str, ...]


def _compile(pattern_text: str) -> re.Pattern[str]:
    return re.compile(pattern_text, re.IGNORECASE)


SKILL_SPECS: tuple[SkillSpec, ...] = (
    SkillSpec("Python", "Programming", _compile(r"\bpython\b"), ("python", "py3", "python3")),
    SkillSpec("SQL", "Data", _compile(r"(?<![a-z0-9])(t-?sql|pl/?sql|sql)(?![a-z0-9])"), ("sql", "t-sql", "tsql", "pl/sql", "plsql")),
    SkillSpec("PostgreSQL", "Data", _compile(r"\b(postgre\s*sql|postgresql|postgres|psql)\b"), ("postgres", "postgresql", "postgre sql", "psql")),
    SkillSpec("MySQL", "Data", _compile(r"\bmy\s*sql\b"), ("mysql", "my sql")),
    SkillSpec("Excel", "Analytics", _compile(r"\b(ms\s*excel|microsoft\s*excel|excel)\b"), ("excel", "ms excel", "microsoft excel")),
    SkillSpec("Power BI", "Analytics", _compile(r"\bpower\s*bi\b"), ("power bi", "powerbi")),
    SkillSpec("Tableau", "Analytics", _compile(r"\btableau\b"), ("tableau",)),
    SkillSpec("Looker", "Analytics", _compile(r"\blooker(\s*studio)?\b"), ("looker", "looker studio")),
    SkillSpec("Statistics", "Analytics", _compile(r"\b(statistics|statistical\s+analysis|hypothesis\s+testing|a/b\s+testing)\b"), ("statistics", "statistical analysis", "a/b testing")),
    SkillSpec("Data Visualization", "Analytics", _compile(r"\b(data\s+visualization|data\s+viz|matplotlib|seaborn|plotly)\b"), ("data visualization", "data viz", "matplotlib", "seaborn", "plotly")),
    SkillSpec("R", "Programming", _compile(r"(?:(?<=\bPython[/, ])|(?<=^)|(?<=[\s(/,]))R(?=\s*(?:programming|language|studio|[,/)]|$))"), ("r", "r programming", "rstudio")),
    SkillSpec("JavaScript", "Programming", _compile(r"\b(javascript|ecmascript|js)\b"), ("javascript", "js", "ecmascript")),
    SkillSpec("TypeScript", "Programming", _compile(r"\b(typescript|ts)\b"), ("typescript", "ts")),
    SkillSpec("Java", "Programming", _compile(r"\bjava\b(?!\s*script)"), ("java",)),
    SkillSpec("Go", "Programming", _compile(r"\b(golang|go\s+programming)\b"), ("go", "golang")),
    SkillSpec("C++", "Programming", _compile(r"(?<![a-z0-9])c\+\+(?![a-z0-9])"), ("c++", "cpp")),
    SkillSpec("C#", "Programming", _compile(r"(?<![a-z0-9])c#(?![a-z0-9])"), ("c#", "csharp")),
    SkillSpec("Scala", "Programming", _compile(r"\bscala\b"), ("scala",)),
    SkillSpec("React", "Frontend", _compile(r"\b(react\.?js|reactjs|react)\b"), ("react", "reactjs", "react.js")),
    SkillSpec("Next.js", "Frontend", _compile(r"\bnext\.?js\b"), ("next.js", "nextjs")),
    SkillSpec("Node.js", "Backend", _compile(r"\b(node\.?js|nodejs)\b"), ("node.js", "nodejs", "node")),
    SkillSpec("FastAPI", "Backend", _compile(r"\bfast\s*api\b"), ("fastapi", "fast api")),
    SkillSpec("Django", "Backend", _compile(r"\bdjango\b"), ("django",)),
    SkillSpec("Flask", "Backend", _compile(r"\bflask\b"), ("flask",)),
    SkillSpec("Spring Boot", "Backend", _compile(r"\bspring\s*boot\b"), ("spring boot",)),
    SkillSpec("REST APIs", "Backend", _compile(r"\b(rest\s*apis?|restful\s*apis?|rest\s+services)\b"), ("rest api", "rest apis", "restful", "rest")),
    SkillSpec("GraphQL", "Backend", _compile(r"\bgraph\s*ql\b"), ("graphql",)),
    SkillSpec("AWS", "Cloud", _compile(r"\b(aws|amazon\s+web\s+services)\b"), ("aws", "amazon web services")),
    SkillSpec("Azure", "Cloud", _compile(r"\b(microsoft\s+azure|azure)\b"), ("azure", "microsoft azure")),
    SkillSpec("GCP", "Cloud", _compile(r"\b(gcp|google\s+cloud(\s+platform)?)\b"), ("gcp", "google cloud", "google cloud platform")),
    SkillSpec("Docker", "Infrastructure", _compile(r"\bdocker\b"), ("docker",)),
    SkillSpec("Kubernetes", "Infrastructure", _compile(r"\b(kubernetes|k8s)\b"), ("kubernetes", "k8s")),
    SkillSpec("Terraform", "Infrastructure", _compile(r"\bterraform\b"), ("terraform",)),
    SkillSpec("CI/CD", "Infrastructure", _compile(r"\b(ci\s*/?\s*cd|github\s+actions|jenkins|gitlab\s+ci)\b"), ("ci/cd", "cicd", "jenkins", "github actions")),
    SkillSpec("Linux", "Infrastructure", _compile(r"\blinux\b"), ("linux",)),
    SkillSpec("Git", "Infrastructure", _compile(r"\b(git|github|gitlab|bitbucket)\b"), ("git", "github", "gitlab")),
    SkillSpec("Pandas", "Data", _compile(r"\bpandas\b"), ("pandas",)),
    SkillSpec("NumPy", "Data", _compile(r"\bnumpy\b"), ("numpy",)),
    SkillSpec("Snowflake", "Data", _compile(r"\bsnowflake\b"), ("snowflake",)),
    SkillSpec("BigQuery", "Data", _compile(r"\bbig\s*query\b"), ("bigquery", "big query")),
    SkillSpec("Databricks", "Data", _compile(r"\bdatabricks\b"), ("databricks",)),
    SkillSpec("Apache Spark", "Data", _compile(r"\b(apache\s+spark|pyspark|spark)\b"), ("spark", "pyspark", "apache spark")),
    SkillSpec("Apache Airflow", "Data", _compile(r"\b(apache\s+airflow|airflow)\b"), ("airflow", "apache airflow")),
    SkillSpec("dbt", "Data", _compile(r"\bdbt\b"), ("dbt", "data build tool")),
    SkillSpec("Kafka", "Data", _compile(r"\b(apache\s+kafka|kafka)\b"), ("kafka", "apache kafka")),
    SkillSpec("ETL / ELT", "Data", _compile(r"\b(etl|elt|data\s+pipelines?)\b"), ("etl", "elt", "data pipeline", "data pipelines")),
    SkillSpec("MongoDB", "Data", _compile(r"\b(mongo\s*db|mongodb|mongo)\b"), ("mongodb", "mongo db", "mongo")),
    SkillSpec("Redis", "Data", _compile(r"\bredis\b"), ("redis",)),
    SkillSpec("Machine Learning", "AI / ML", _compile(r"\b(machine\s+learning|ml\s+models?|predictive\s+modeling)\b"), ("machine learning", "ml")),
    SkillSpec("Deep Learning", "AI / ML", _compile(r"\bdeep\s+learning\b"), ("deep learning",)),
    SkillSpec("Scikit-learn", "AI / ML", _compile(r"\b(scikit[-\s]*learn|sklearn)\b"), ("scikit-learn", "sklearn", "scikit learn")),
    SkillSpec("PyTorch", "AI / ML", _compile(r"\bpytorch\b"), ("pytorch",)),
    SkillSpec("TensorFlow", "AI / ML", _compile(r"\btensor\s*flow\b"), ("tensorflow", "tensor flow")),
    SkillSpec("LangChain", "AI / ML", _compile(r"\blang\s*chain\b"), ("langchain", "lang chain")),
    SkillSpec("LangGraph", "AI / ML", _compile(r"\blang\s*graph\b"), ("langgraph", "lang graph")),
    SkillSpec("LLMs / GenAI", "AI / ML", _compile(r"\b(llms?|large\s+language\s+models?|generative\s+ai|gen\s*ai|openai)\b"), ("llm", "llms", "large language model", "large language models", "genai", "generative ai", "openai")),
    SkillSpec("RAG", "AI / ML", _compile(r"\b(rag|retrieval[- ]augmented\s+generation)\b"), ("rag", "retrieval augmented generation")),
    SkillSpec("NLP", "AI / ML", _compile(r"\b(nlp|natural\s+language\s+processing)\b"), ("nlp", "natural language processing")),
    SkillSpec("Data Modeling", "Data", _compile(r"\b(data\s+modeling|data\s+warehousing|snowflake\s+schema|star\s+schema)\b"), ("data modeling", "data warehousing")),
    SkillSpec("Jira / Agile", "Process", _compile(r"\b(jira|scrum|agile)\b"), ("jira", "agile", "scrum")),
)

ALIAS_TO_CANONICAL: dict[str, tuple[str, str]] = {}
for spec in SKILL_SPECS:
    ALIAS_TO_CANONICAL[spec.canonical.lower()] = (spec.canonical, spec.category)
    for alias in spec.aliases:
        ALIAS_TO_CANONICAL[alias.lower()] = (spec.canonical, spec.category)


def normalize_skill_name(raw_skill: str) -> tuple[str, str]:
    cleaned = re.sub(r"\s+", " ", (raw_skill or "").strip())
    if not cleaned:
        return "", "Other"
    lookup = cleaned.lower()
    if lookup in ALIAS_TO_CANONICAL:
        return ALIAS_TO_CANONICAL[lookup]
    for spec in SKILL_SPECS:
        if spec.pattern.search(cleaned):
            return spec.canonical, spec.category
    return cleaned[:40], "Domain / Other"


def extract_posting_skills(posting: NormalizedJobPosting) -> set[str]:
    combined = f"{posting.title}\n{posting.description}"
    found: set[str] = set()
    for spec in SKILL_SPECS:
        if spec.pattern.search(combined):
            found.add(spec.canonical)
    return found


def aggregate_skill_counts(
    postings: list[NormalizedJobPosting],
    llm_annotations: dict[int, list[str]] | None = None,
    top_n: int = 15,
) -> list[SkillMetric]:
    total = len(postings)
    if total == 0:
        return []
    counts: dict[str, int] = {}
    categories: dict[str, str] = {}
    for index, posting in enumerate(postings):
        per_posting_skills: set[str] = set()
        for skill in extract_posting_skills(posting):
            canonical, category = normalize_skill_name(skill)
            if canonical:
                per_posting_skills.add(canonical)
                categories[canonical] = category
        if llm_annotations and index in llm_annotations:
            for extra in llm_annotations[index]:
                canonical, category = normalize_skill_name(extra)
                if canonical:
                    per_posting_skills.add(canonical)
                    categories.setdefault(canonical, category)
        for canonical in per_posting_skills:
            counts[canonical] = counts.get(canonical, 0) + 1

    sorted_items = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:top_n]
    return [
        SkillMetric(
            rank=rank,
            skill=skill_name,
            posting_count=count,
            share_pct=round((count / total) * 100.0, 1),
            category=categories.get(skill_name, "Other"),
        )
        for rank, (skill_name, count) in enumerate(sorted_items, start=1)
    ]
