"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Role = exports.CaseState = void 0;
var CaseState;
(function (CaseState) {
    CaseState[CaseState["Draft"] = 0] = "Draft";
    CaseState[CaseState["Active"] = 1] = "Active";
    CaseState[CaseState["TriggerSubmitted"] = 2] = "TriggerSubmitted";
    CaseState[CaseState["UnderReview"] = 3] = "UnderReview";
    CaseState[CaseState["Verified"] = 4] = "Verified";
    CaseState[CaseState["ReleaseAuthorized"] = 5] = "ReleaseAuthorized";
    CaseState[CaseState["Released"] = 6] = "Released";
})(CaseState || (exports.CaseState = CaseState = {}));
var Role;
(function (Role) {
    Role[Role["None"] = 0] = "None";
    Role[Role["Owner"] = 1] = "Owner";
    Role[Role["AccessNominee"] = 2] = "AccessNominee";
    Role[Role["Verifier"] = 3] = "Verifier";
    Role[Role["Reviewer"] = 4] = "Reviewer";
    Role[Role["Issuer"] = 5] = "Issuer";
})(Role || (exports.Role = Role = {}));
