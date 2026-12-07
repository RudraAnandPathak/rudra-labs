"""Discipline definitions and transparent classification rules.

A work is assigned to ONE discipline from OpenAlex's `primary_topic` (topic -> subfield -> field).
The mapping below is the complete classification method; there is no learned classifier.
"""
DISCIPLINES = [
    # slug, label, OpenAlex filter that selects the discipline's works, rule text, description
    dict(slug="physics", label="Physics", filter="primary_topic.field.id:31,primary_topic.subfield.id:!3103",
         rule="Field 'Physics and Astronomy' except subfield 'Astronomy and Astrophysics'"),
    dict(slug="astronomy", label="Astronomy", filter="primary_topic.subfield.id:3103",
         rule="Subfield 'Astronomy and Astrophysics'"),
    dict(slug="mathematics", label="Mathematics", filter="primary_topic.field.id:26", rule="Field 'Mathematics'"),
    dict(slug="chemistry", label="Chemistry", filter="primary_topic.field.id:16", rule="Field 'Chemistry'"),
    dict(slug="biology", label="Biology", filter="primary_topic.field.id:13|11|24",
         rule="Fields 'Biochemistry, Genetics and Molecular Biology', 'Agricultural and Biological Sciences', 'Immunology and Microbiology'"),
    dict(slug="computer-science", label="Computer Science", filter="primary_topic.field.id:17,primary_topic.subfield.id:!1702|1707",
         rule="Field 'Computer Science' except subfields 'Artificial Intelligence' and 'Computer Vision and Pattern Recognition'"),
    dict(slug="ai", label="Artificial Intelligence", filter="primary_topic.subfield.id:1702|1707",
         rule="Subfields 'Artificial Intelligence' and 'Computer Vision and Pattern Recognition'"),
    dict(slug="earth-sciences", label="Earth Sciences", filter="primary_topic.field.id:19", rule="Field 'Earth and Planetary Sciences'"),
    dict(slug="materials", label="Materials Science", filter="primary_topic.field.id:25", rule="Field 'Materials Science'"),
    dict(slug="engineering", label="Engineering", filter="primary_topic.field.id:22|15", rule="Fields 'Engineering' and 'Chemical Engineering'"),
    dict(slug="medicine", label="Medicine & Biomedical", filter="primary_topic.field.id:27|28|30",
         rule="Fields 'Medicine', 'Neuroscience' and 'Pharmacology, Toxicology and Pharmaceutics'"),
    dict(slug="environment", label="Environmental Science", filter="primary_topic.field.id:23", rule="Field 'Environmental Science'"),
    dict(slug="economics", label="Economics & Quantitative", filter="primary_topic.field.id:20", rule="Field 'Economics, Econometrics and Finance'"),
]
SLUGS = [d["slug"] for d in DISCIPLINES]

# Subfield/field id -> discipline slug (applied to a work's primary topic). Subfield rules win over field rules.
SUBFIELD_RULES = {"3103": "astronomy", "1702": "ai", "1707": "ai"}
FIELD_RULES = {"31": "physics", "26": "mathematics", "16": "chemistry", "13": "biology", "11": "biology", "24": "biology",
               "17": "computer-science", "19": "earth-sciences", "25": "materials", "22": "engineering", "15": "engineering",
               "27": "medicine", "28": "medicine", "30": "medicine", "23": "environment", "20": "economics"}


def discipline_of(field_id: str | None, subfield_id: str | None) -> str | None:
    if subfield_id and subfield_id in SUBFIELD_RULES: return SUBFIELD_RULES[subfield_id]
    if field_id and field_id in FIELD_RULES: return FIELD_RULES[field_id]
    return None

# Topics the product brief names explicitly; they are looked up by name in OpenAlex's topic list.
SEED_TOPIC_QUERIES = [
    "quantum computing", "protein structure prediction", "explainable artificial intelligence", "CRISPR genome editing",
    "dark matter", "climate modeling", "photosynthesis", "gravitational waves", "perovskite solar cells", "graphene",
    "large language models", "mRNA vaccines", "deep learning", "exoplanets", "genetic variation", "thermodynamics",
]
TREND_YEARS = list(range(2010, 2026))     # 2026 is incomplete at the retrieval date
TOPICS_PER_DISCIPLINE = {"volume": 4, "growth": 3}
STRATA = {"top_cited": 70, "recent": 55, "other": 55}   # works per topic
