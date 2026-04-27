function cloneChannelMap(channels) {
  if (!channels || typeof channels !== 'object') {
    return {};
  }

  const result = {};
  for (const [channel, value] of Object.entries(channels)) {
    result[channel] = value && typeof value === 'object'
      ? { ...value, ...(Array.isArray(value.servers) ? { servers: [...value.servers] } : {}) }
      : value;
  }
  return result;
}

function cloneStringList(value) {
  return Array.isArray(value) ? [...value] : [];
}

function cloneBusinessKnowledge(knowledge) {
  if (!knowledge || typeof knowledge !== 'object') {
    return undefined;
  }

  return {
    ...(Array.isArray(knowledge.configs) ? { configs: cloneStringList(knowledge.configs) } : {}),
    ...(Array.isArray(knowledge.utils) ? { utils: cloneStringList(knowledge.utils) } : {}),
  };
}

function cloneSharedKnowledge(knowledge) {
  if (!knowledge || typeof knowledge !== 'object') {
    return undefined;
  }

  return {
    ...(Array.isArray(knowledge.sharedImports)
      ? { sharedImports: cloneStringList(knowledge.sharedImports) }
      : {}),
  };
}

function normalizeProjectConfig({ indexConfig, deployConfig, authConfig, businessesConfig }) {
  const businesses = [];
  const businessesByKey = {};
  const businessOrder = [];

  for (const item of businessesConfig.items || []) {
    if (businessesByKey[item.key]) {
      throw new Error(`Duplicate business key: ${item.key}`);
    }

    const normalizedBusiness = {
      key: item.key,
      label: item.label,
      scopeRoots: Array.isArray(item.scopeRoots) ? [...item.scopeRoots] : [],
      ...(item.qa && typeof item.qa === 'object'
        ? {
            qa: {
              ...item.qa,
            },
          }
        : {}),
      ...(item.knowledge && typeof item.knowledge === 'object'
        ? {
            knowledge: cloneBusinessKnowledge(item.knowledge),
          }
        : {}),
      channels: cloneChannelMap(item.channels),
    };

    businesses.push(normalizedBusiness);
    businessesByKey[item.key] = normalizedBusiness;
    businessOrder.push(item.key);
  }

  return {
    project: indexConfig.project,
    workspace: { ...indexConfig.workspace },
    deploy: {
      ...deployConfig,
      ...(authConfig.sshUser ? { sshUser: authConfig.sshUser } : {}),
      ...((deployConfig.bootstrap || authConfig.bootstrap)
        ? {
            bootstrap: {
              ...(deployConfig.bootstrap ? { ...deployConfig.bootstrap } : {}),
              ...(authConfig.bootstrap ? { ...authConfig.bootstrap } : {}),
            },
          }
        : {}),
      channels: cloneChannelMap(deployConfig.channels),
    },
    ...(businessesConfig.sharedKnowledge && typeof businessesConfig.sharedKnowledge === 'object'
      ? {
          sharedKnowledge: cloneSharedKnowledge(businessesConfig.sharedKnowledge),
        }
      : {}),
    businesses,
    businessesByKey,
    businessOrder,
  };
}

module.exports = {
  normalizeProjectConfig,
};
