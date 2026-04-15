const test = require('node:test');
const assert = require('node:assert/strict');

const {
  deriveAssignedTo,
  normalizeBugType,
} = require('./resolve-bug-rules');

const rules = {
  defaultAssignTo: 'openedBy',
  typeValueToLabelMap: {
    '3': 'ui补充',
    ui: 'UI还原',
  },
  rules: [
    {
      name: 'user-feedback-to-qa',
      when: {
        titleIncludes: ['用户反馈'],
      },
      assignTo: {
        kind: 'account',
        account: 'qa-account',
      },
    },
    {
      name: 'product-or-design-non-ui-to-qa',
      when: {
        openedByIn: ['product-account', 'designer-account'],
        typeNotIn: ['ui补充', 'UI还原'],
      },
      assignTo: {
        kind: 'account',
        account: 'qa-account',
      },
    },
  ],
};

test('normalizeBugType maps raw values and keeps labels unchanged', () => {
  assert.equal(normalizeBugType('3', rules), 'ui补充');
  assert.equal(normalizeBugType('ui', rules), 'UI还原');
  assert.equal(normalizeBugType('ui补充', rules), 'ui补充');
  assert.equal(normalizeBugType('UI还原', rules), 'UI还原');
  assert.equal(normalizeBugType('codeerror', rules), 'codeerror');
});

test('title match has highest priority and routes to QA', () => {
  const assignedTo = deriveAssignedTo(
    {
      title: '【影视】用户反馈: 文件夹展示异常',
      type: 'ui补充',
      openedBy: { account: 'designer-account' },
    },
    rules
  );

  assert.equal(assignedTo, 'qa-account');
});

test('product or design non-ui bugs route to QA', () => {
  const assignedTo = deriveAssignedTo(
    {
      title: '播放器按钮状态不正确',
      type: 'codeerror',
      openedBy: { account: 'product-account' },
    },
    rules
  );

  assert.equal(assignedTo, 'qa-account');
});

test('ui补充 and UI还原 route back to the opener', () => {
  const assignedTo = deriveAssignedTo(
    {
      title: '文件夹视图缺少图标展示',
      type: 'ui补充',
      openedBy: { account: 'designer-account' },
    },
    rules
  );

  assert.equal(assignedTo, 'designer-account');
});

test('other bugs default back to openedBy', () => {
  const assignedTo = deriveAssignedTo(
    {
      title: '测试同学自提问题',
      type: 'codeerror',
      openedBy: { account: 'qa-account' },
    },
    rules
  );

  assert.equal(assignedTo, 'qa-account');
});

test('qa assignment can come from runtime context', () => {
  const assignedTo = deriveAssignedTo(
    {
      title: '【OS】用户反馈: 空间数据异常',
      type: 'codeerror',
      openedBy: { account: 'pm-account' },
    },
    {
      defaultAssignTo: 'openedBy',
      rules: [
        {
          name: 'route-to-business-qa',
          when: {
            titleIncludes: ['用户反馈'],
          },
          assignTo: {
            kind: 'qa',
          },
        },
      ],
    },
    {
      qa: {
        account: 'zenghuankai',
      },
    },
  );

  assert.equal(assignedTo, 'zenghuankai');
});

test('qa assignment can come from rules config', () => {
  const assignedTo = deriveAssignedTo(
    {
      title: '【影视】用户反馈: 播放器异常',
      type: 'codeerror',
      openedBy: { account: 'pm-account' },
    },
    {
      defaultAssignTo: 'openedBy',
      qa: {
        account: 'duling',
      },
      rules: [
        {
          name: 'route-to-global-qa',
          when: {
            titleIncludes: ['用户反馈'],
          },
          assignTo: {
            kind: 'qa',
          },
        },
      ],
    },
  );

  assert.equal(assignedTo, 'duling');
});

test('qa assignment fails loudly when no qa account is available', () => {
  assert.throws(
    () => deriveAssignedTo(
      {
        title: '【OS】用户反馈: 空间数据异常',
        type: 'codeerror',
        openedBy: { account: 'pm-account' },
      },
      {
        defaultAssignTo: 'openedBy',
        rules: [
          {
            name: 'route-to-business-qa',
            when: {
              titleIncludes: ['用户反馈'],
            },
            assignTo: {
              kind: 'qa',
            },
          },
        ],
      },
    ),
    /Missing qa account/,
  );
});
