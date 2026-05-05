"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BASE_SCHEMAS = exports.ISSUER_HINTS = exports.CATEGORY_KEYWORDS = exports.ALLOWED_CATEGORIES = void 0;
exports.ALLOWED_CATEGORIES = [
    "education",
    "employment",
    "skill",
    "compliance",
    "award"
];
exports.CATEGORY_KEYWORDS = {
    education: [
        "student",
        "university",
        "college",
        "graduation",
        "degree",
        "course",
        "program",
        "semester",
    ],
    employment: [
        "employee",
        "employment",
        "job",
        "hr",
        "role",
        "experience",
        "work",
        "internship",
    ],
    skill: [
        "skill",
        "training",
        "assessment",
        "exam",
        "completion",
        "workshop",
        "bootcamp",
        "certification",
    ],
    compliance: [
        "compliance",
        "iso",
        "audit",
        "standard",
        "regulation",
        "safety",
        "policy",
        "governance",
    ],
    award: [
        "award",
        "recognition",
        "winner",
        "merit",
        "honor",
        "achievement",
        "prize",
        "best",
    ],
};
exports.ISSUER_HINTS = {
    education: ["university", "college", "school", "academy", "institute"],
    employment: ["company", "organization", "enterprise", "hr", "employer"],
    skill: ["training", "bootcamp", "platform", "academy", "institute"],
    compliance: ["audit", "certification body", "regulator", "authority"],
    award: ["committee", "foundation", "association", "board", "jury"],
};
exports.BASE_SCHEMAS = {
    education: {
        required_fields: [
            "student_full_name",
            "degree_or_program",
            "institution_name",
            "start_date",
            "end_date",
            "issuer_signature"
        ],
        optional_fields: ["grade", "accreditation_id"],
        expiry_recommended: false,
        revocation_required: true
    },
    employment: {
        required_fields: [
            "employee_name",
            "role",
            "organization",
            "start_date",
            "end_date",
            "authorized_signatory"
        ],
        optional_fields: ["performance_summary"],
        expiry_recommended: false,
        revocation_required: true
    },
    skill: {
        required_fields: [
            "candidate_name",
            "skill_name",
            "assessment_method",
            "issue_date",
            "issuer_name"
        ],
        optional_fields: ["score", "expiry_date"],
        expiry_recommended: true,
        revocation_required: true
    },
    compliance: {
        required_fields: [
            "entity_name",
            "compliance_standard",
            "certification_body",
            "valid_from",
            "valid_until"
        ],
        optional_fields: ["audit_reference"],
        expiry_recommended: true,
        revocation_required: true
    },
    award: {
        required_fields: [
            "recipient_name",
            "award_title",
            "awarding_body",
            "date_awarded"
        ],
        optional_fields: ["selection_criteria"],
        expiry_recommended: false,
        revocation_required: false
    }
};
