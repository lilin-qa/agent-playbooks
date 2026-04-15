function cleanString(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

function cleanStringList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => cleanString(String(item)))
    .filter(Boolean);
}

function getTypeValueToLabelMap(rules) {
  if (!rules || typeof rules !== 'object') return {};
  const map = rules.typeValueToLabelMap;
  if (!map || typeof map !== 'object') return {};
  return map;
}

function normalizeBugType(rawType, rules) {
  const type = cleanString(String(rawType || ''));
  if (!type) return '';

  const typeMap = getTypeValueToLabelMap(rules);
  return cleanString(typeMap[type]) || type;
}

function getOpenedByAccount(bug) {
  if (!bug || typeof bug !== 'object') return '';
  return cleanString(bug.openedBy?.account || bug.openedBy || '');
}

function getBugTitle(bug) {
  if (!bug || typeof bug !== 'object') return '';
  return cleanString(bug.title || bug.data?.title || '');
}

function getBugType(bug) {
  if (!bug || typeof bug !== 'object') return '';
  return cleanString(bug.type || bug.data?.type || '');
}

function matchesRule(rule, context) {
  if (!rule || typeof rule !== 'object') return false;

  const when = rule.when && typeof rule.when === 'object' ? rule.when : {};
  const titleIncludes = cleanStringList(when.titleIncludes);
  const openedByIn = cleanStringList(when.openedByIn);
  const typeIn = cleanStringList(when.typeIn);
  const typeNotIn = cleanStringList(when.typeNotIn);

  if (titleIncludes.length > 0 && !titleIncludes.some((keyword) => context.title.includes(keyword))) {
    return false;
  }

  if (openedByIn.length > 0 && !openedByIn.includes(context.openedBy)) {
    return false;
  }

  if (typeIn.length > 0 && !typeIn.includes(context.normalizedType)) {
    return false;
  }

  if (typeNotIn.length > 0 && typeNotIn.includes(context.normalizedType)) {
    return false;
  }

  return true;
}

function getQaAccount(rules, runtimeContext) {
  const runtimeQa = cleanString(runtimeContext?.qa?.account || '');
  if (runtimeQa) return runtimeQa;

  const ruleQa = cleanString(rules?.qa?.account || '');
  if (ruleQa) return ruleQa;

  throw new Error('Missing qa account for bug resolution');
}

function resolveAssignTo(assignTo, openedBy, rules, runtimeContext) {
  if (assignTo === 'openedBy') return openedBy;
  if (!assignTo || typeof assignTo !== 'object') return '';

  if (assignTo.kind === 'openedBy') {
    return openedBy;
  }

  if (assignTo.kind === 'account') {
    return cleanString(assignTo.account);
  }

  if (assignTo.kind === 'qa') {
    return getQaAccount(rules, runtimeContext);
  }

  return '';
}

function deriveAssignedToFromRules(bug, rules, runtimeContext = {}) {
  const openedBy = getOpenedByAccount(bug);
  if (!openedBy) return '';

  const context = {
    title: getBugTitle(bug),
    openedBy,
    normalizedType: normalizeBugType(getBugType(bug), rules),
  };

  const ruleList = Array.isArray(rules?.rules) ? rules.rules : [];
  for (const rule of ruleList) {
    if (!matchesRule(rule, context)) continue;

    const resolved = resolveAssignTo(rule.assignTo, openedBy, rules, runtimeContext);
    if (resolved) return resolved;
  }

  const defaultAssignedTo = resolveAssignTo(rules?.defaultAssignTo, openedBy, rules, runtimeContext);
  return defaultAssignedTo || openedBy;
}

function deriveAssignedTo(bug, rules, runtimeContext = {}) {
  return deriveAssignedToFromRules(bug, rules, runtimeContext);
}

module.exports = {
  deriveAssignedTo,
  normalizeBugType,
};
