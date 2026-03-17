"""
Smart matching algorithm for finding potential matches between lost and found items.

Scoring criteria:
1. Keyword overlap in title and description
2. Location similarity (case-insensitive substring matching)
3. Date proximity (items closer in date score higher)
"""
import re

# Common English stop words to ignore when matching
STOP_WORDS = {
    'a', 'an', 'the', 'is', 'was', 'were', 'are', 'be', 'been', 'being',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
    'should', 'may', 'might', 'shall', 'can', 'need', 'dare', 'ought',
    'used', 'to', 'of', 'in', 'for', 'on', 'with', 'at', 'by', 'from',
    'as', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
    'between', 'out', 'off', 'over', 'under', 'again', 'further', 'then',
    'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'both',
    'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor',
    'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just',
    'because', 'but', 'and', 'or', 'if', 'while', 'it', 'its', 'i', 'my',
    'me', 'we', 'our', 'you', 'your', 'he', 'she', 'they', 'them', 'this',
    'that', 'these', 'those', 'am', 'up', 'down', 'about', 'which', 'who',
    'whom', 'what', 'lost', 'found', 'item', 'please', 'help', 'looking',
}


def tokenize(text):
    """Extract meaningful keywords from text, ignoring stop words."""
    words = re.findall(r'[a-zA-Z0-9]+', text.lower())
    return set(w for w in words if w not in STOP_WORDS and len(w) > 1)


def keyword_score(item1, item2):
    """
    Calculate keyword overlap score between two items.
    Considers both title and description fields.
    Returns a score between 0 and 1.
    """
    # Title keywords have higher weight
    title_kw1 = tokenize(item1.title)
    title_kw2 = tokenize(item2.title)
    desc_kw1 = tokenize(item1.description)
    desc_kw2 = tokenize(item2.description)

    # Combined keywords
    all_kw1 = title_kw1 | desc_kw1
    all_kw2 = title_kw2 | desc_kw2

    if not all_kw1 or not all_kw2:
        return 0.0

    # Title-to-title overlap (weighted 2x)
    title_overlap = len(title_kw1 & title_kw2)
    # Cross-field overlap
    cross_overlap = len(all_kw1 & all_kw2)
    # Total possible
    total_possible = max(len(all_kw1), len(all_kw2))

    if total_possible == 0:
        return 0.0

    score = (title_overlap * 2 + cross_overlap) / (total_possible * 3)
    return min(score, 1.0)


def location_score(item1, item2):
    """
    Calculate location similarity score.
    Uses case-insensitive substring matching and word overlap.
    Returns a score between 0 and 1.
    """
    loc1 = item1.location.lower().strip()
    loc2 = item2.location.lower().strip()

    if not loc1 or not loc2:
        return 0.0

    # Exact match
    if loc1 == loc2:
        return 1.0

    # Substring match (one location contains the other)
    if loc1 in loc2 or loc2 in loc1:
        return 0.8

    # Word overlap
    words1 = set(re.findall(r'[a-zA-Z0-9]+', loc1))
    words2 = set(re.findall(r'[a-zA-Z0-9]+', loc2))
    if words1 and words2:
        overlap = len(words1 & words2) / max(len(words1), len(words2))
        return overlap * 0.7

    return 0.0


def date_score(item1, item2):
    """
    Calculate date proximity score.
    Items reported closer together in time score higher.
    Returns a score between 0 and 1.
    """
    if not item1.date_lost_found or not item2.date_lost_found:
        return 0.0

    diff = abs((item1.date_lost_found - item2.date_lost_found).days)

    # Same day
    if diff == 0:
        return 1.0
    # Within 3 days
    elif diff <= 3:
        return 0.8
    # Within a week
    elif diff <= 7:
        return 0.6
    # Within 2 weeks
    elif diff <= 14:
        return 0.4
    # Within a month
    elif diff <= 30:
        return 0.2
    else:
        return 0.05


def find_matches(target_item, candidate_items, min_score=0.1, max_results=10):
    """
    Find the best matching items for the given target item.

    Args:
        target_item: The Item to find matches for
        candidate_items: QuerySet of potential matching items
        min_score: Minimum score threshold (0-1)
        max_results: Maximum number of matches to return

    Returns:
        List of (item, score) tuples sorted by score descending
    """
    results = []

    for candidate in candidate_items:
        # Skip same-type items (only match lost↔found)
        if candidate.item_type == target_item.item_type:
            continue
        # Skip resolved items
        if candidate.status != 'active':
            continue
        # Skip same owner
        if candidate.owner_id == target_item.owner_id:
            continue

        # Calculate weighted score
        kw = keyword_score(target_item, candidate)
        loc = location_score(target_item, candidate)
        dt = date_score(target_item, candidate)

        # Weighted combination: keywords 50%, location 30%, date 20%
        total = (kw * 0.50) + (loc * 0.30) + (dt * 0.20)

        if total >= min_score:
            results.append({
                'item': candidate,
                'score': round(total * 100, 1),  # Convert to percentage
                'keyword_score': round(kw * 100, 1),
                'location_score': round(loc * 100, 1),
                'date_score': round(dt * 100, 1),
            })

    # Sort by score descending
    results.sort(key=lambda x: x['score'], reverse=True)
    return results[:max_results]
