/** Role-aware DTO privacy (D3 / BR-04). */
export function toExpertReviewDto(row: Record<string, unknown>) {
  const {
    created_by, author_id, author_name, national_id, participants, organization_path,
    ...rest
  } = row;
  void created_by; void author_id; void author_name; void national_id; void participants; void organization_path;
  return { ...rest, _dto: "ExpertReviewDto" };
}

export function toPublicKnowledgeDto(row: Record<string, unknown>) {
  const {
    reviews, reviewer_id, reviewer_ids, review_scores, review_reasons, created_by,
    author_id, national_id, ...rest
  } = row;
  void reviews; void reviewer_id; void reviewer_ids; void review_scores; void review_reasons;
  void created_by; void author_id; void national_id;
  return {
    id: rest.id,
    title: rest.title,
    summary: rest.summary,
    body: rest.body,
    final_score: rest.final_score,
    published_at: rest.published_at ?? rest.updated_at,
    status: rest.status,
    _dto: "PublicKnowledgeDto",
  };
}

export function toAuthorKnowledgeDto(row: Record<string, unknown>) {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    return_reason: row.return_reason ?? null,
    correction_deadline_at: row.correction_deadline_at ?? null,
    final_score: row.final_score ?? null,
    _dto: "AuthorKnowledgeDto",
  };
}

export function toManagerKnowledgeDto(row: Record<string, unknown>) {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    author_id: row.created_by,
    organ_path: row.organ_path,
    final_score: row.final_score ?? null,
    open_reports: row.open_reports ?? 0,
    _dto: "ManagerKnowledgeDto",
  };
}

export function pickDto(role: string, row: Record<string, unknown>) {
  if (role.includes("expert")) return toExpertReviewDto(row);
  if (role.includes("reader")) return toPublicKnowledgeDto(row);
  if (role.includes("author")) return toAuthorKnowledgeDto(row);
  if (role.includes("knowledge_manager") || role.includes("kms_team")) return toManagerKnowledgeDto(row);
  return toPublicKnowledgeDto(row);
}
