// Blockly のブロック定義と見た目（色・フォント・カテゴリ）
(function () {
  const B = window.Blockly;

  // 今のステージの変数名（ドロップダウンの中身）。app.js が差しかえる
  const ctx = { vars: ['手紙'], listName: '換字表' };
  const varOptions = () => ctx.vars.map((n) => [n, n]);

  const FLAG = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 3v19" stroke="#45993d" stroke-width="2.4" stroke-linecap="round"/><path d="M6 4c4-2 7 2 12 0v9c-5 2-8-2-12 0z" fill="#4cbf56" stroke="#45993d" stroke-width="1.4" stroke-linejoin="round"/></svg>'
  );

  const C = {
    event: ['#FFBF00', '#E6AC00', '#CC9900'],
    post: ['#4C97FF', '#4280D7', '#3373CC'],
    looks: ['#9966FF', '#855CD6', '#774DCB'],
    control: ['#FFAB19', '#EC9C13', '#CF8B17'],
    op: ['#59C059', '#46B946', '#389438'],
    var: ['#FF8C1A', '#FF8000', '#DB6E00'],
    list: ['#FF661A', '#FF5500', '#E64D00'],
  };
  const style = (c) => ({ colourPrimary: c[0], colourSecondary: c[1], colourTertiary: c[2] });

  const theme = B.Theme.defineTheme('himitsu', {
    base: B.Themes.Classic,
    blockStyles: {
      event_blocks: Object.assign(style(C.event), { hat: 'cap' }),
      post_blocks: style(C.post),
      looks_blocks: style(C.looks),
      control_blocks: style(C.control),
      op_blocks: style(C.op),
      var_blocks: style(C.var),
      list_blocks: style(C.list),
      num_blocks: { colourPrimary: '#FFFFFF', colourSecondary: '#FFFFFF', colourTertiary: '#C6C6C6' },
    },
    categoryStyles: {
      event_category: { colour: C.event[0] },
      post_category: { colour: C.post[0] },
      looks_category: { colour: C.looks[0] },
      control_category: { colour: C.control[0] },
      op_category: { colour: C.op[0] },
      var_category: { colour: C.var[0] },
    },
    componentStyles: {
      workspaceBackgroundColour: '#F9F9F9',
      toolboxBackgroundColour: '#FFFFFF',
      toolboxForegroundColour: '#575E75',
      flyoutBackgroundColour: '#EEF1F7',
      flyoutOpacity: 1,
      scrollbarColour: '#CECDCE',
      insertionMarkerColour: '#000000',
      insertionMarkerOpacity: 0.2,
    },
    fontStyle: { family: '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif', weight: '700', size: 12 },
    startHats: true,
  });

  const json = [
    { type: 'when_flag', message0: '%1 が押されたとき', args0: [{ type: 'field_image', src: FLAG, width: 24, height: 24, alt: '緑の旗' }], nextStatement: null, style: 'event_blocks', tooltip: '緑の旗をクリックすると、この下のブロックが上から順に動く' },
    { type: 'send', message0: '%1 を送る手紙に書く', args0: [{ type: 'input_value', name: 'VALUE' }], previousStatement: null, nextStatement: null, style: 'post_blocks', tooltip: '値を送る手紙の次のマスに書く。お手本とちがう値を書くとやり直し' },
    { type: 'inbox_empty', message0: '全部読んだ', output: 'Boolean', style: 'post_blocks', tooltip: '届いた手紙に読むものが残っていなければ「はい」' },
    { type: 'say', message0: '%1 と言う', args0: [{ type: 'input_value', name: 'VALUE' }], previousStatement: null, nextStatement: null, style: 'looks_blocks', tooltip: 'コロが値をしゃべる（手数には数えない）。調べものに便利' },
    { type: 'forever', message0: 'ずっと %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'SUBSTACK' }], previousStatement: null, style: 'control_blocks', tooltip: '中のブロックをくりかえす。全部読んだら仕事おわり' },
    { type: 'repeat', message0: '%1 回くりかえす %2 %3', args0: [{ type: 'input_value', name: 'TIMES' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'SUBSTACK' }], previousStatement: null, nextStatement: null, style: 'control_blocks', tooltip: '決まった回数だけくりかえす' },
    { type: 'repeat_until', message0: '%1 まで繰り返す %2 %3', args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'SUBSTACK' }], previousStatement: null, nextStatement: null, style: 'control_blocks', tooltip: '条件が「はい」になるまでくりかえす' },
    { type: 'if', message0: 'もし %1 なら %2 %3', args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'SUBSTACK' }], previousStatement: null, nextStatement: null, style: 'control_blocks', tooltip: '条件が「はい」のときだけ中を動かす' },
    { type: 'if_else', message0: 'もし %1 なら %2 %3', message1: 'でなければ %1 %2', args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'SUBSTACK' }], args1: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'SUBSTACK2' }], previousStatement: null, nextStatement: null, style: 'control_blocks', tooltip: '条件で動きを2つに分ける' },
    { type: 'num', message0: '%1', args0: [{ type: 'field_number', name: 'NUM', value: 0 }], output: 'Number', style: 'num_blocks' },
    { type: 'op_add', message0: '%1 + %2', args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Number', style: 'op_blocks', tooltip: 'たし算（文字モードでは Z の次は A にもどる）' },
    { type: 'op_sub', message0: '%1 − %2', args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Number', style: 'op_blocks', tooltip: 'ひき算（文字モードでは A の前は Z にもどる）' },
    { type: 'op_mul', message0: '%1 × %2', args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Number', style: 'op_blocks', tooltip: 'かけ算' },
    { type: 'op_mod', message0: '%1 を %2 で割ったあまり', args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Number', style: 'op_blocks', tooltip: '割り算のあまり（いつも 0 以上）' },
    { type: 'op_xor', message0: '%1 XOR %2', args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Number', style: 'op_blocks', tooltip: 'ビットごとに、同じなら0・ちがえば1' },
    { type: 'op_eq', message0: '%1 = %2', args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Boolean', style: 'op_blocks', tooltip: '2つの値が同じなら「はい」' },
    { type: 'op_lt', message0: '%1 < %2', args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Boolean', style: 'op_blocks', tooltip: '左が右より小さければ「はい」' },
    { type: 'op_gt', message0: '%1 > %2', args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Boolean', style: 'op_blocks', tooltip: '左が右より大きければ「はい」' },
    { type: 'op_not', message0: '%1 ではない', args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }], output: 'Boolean', style: 'op_blocks', tooltip: '「はい」と「いいえ」を逆にする' },
  ];
  B.common.defineBlocksWithJsonArray(json);

  // 変数のドロップダウンを持つブロック
  const varBlock = (type, build) => {
    B.Blocks[type] = { init() { build(this); } };
  };
  varBlock('take', (b) => {
    b.appendDummyInput().appendField('届いた手紙から1つ読んで').appendField(new B.FieldDropdown(varOptions), 'VAR').appendField('に入れる');
    b.setPreviousStatement(true);
    b.setNextStatement(true);
    b.setStyle('post_blocks');
    b.setTooltip('届いた手紙の次の1つを変数に入れる。もう読むものがなければ、そこで仕事おわり');
  });
  varBlock('var_get', (b) => {
    b.appendDummyInput().appendField(new B.FieldDropdown(varOptions), 'VAR');
    b.setOutput(true, 'Number');
    b.setStyle('var_blocks');
    b.setTooltip('変数の中身');
  });
  varBlock('var_set', (b) => {
    b.appendValueInput('VALUE').appendField(new B.FieldDropdown(varOptions), 'VAR').appendField('を');
    b.appendDummyInput().appendField('にする');
    b.setInputsInline(true);
    b.setPreviousStatement(true);
    b.setNextStatement(true);
    b.setStyle('var_blocks');
    b.setTooltip('変数の中身を入れかえる');
  });
  varBlock('var_change', (b) => {
    b.appendValueInput('VALUE').appendField(new B.FieldDropdown(varOptions), 'VAR').appendField('を');
    b.appendDummyInput().appendField('ずつ変える');
    b.setInputsInline(true);
    b.setPreviousStatement(true);
    b.setNextStatement(true);
    b.setStyle('var_blocks');
    b.setTooltip('変数に数を足す（マイナスなら減る）');
  });
  varBlock('list_item', (b) => {
    b.appendValueInput('INDEX').appendField(ctx.listName).appendField('の');
    b.appendDummyInput().appendField('番目');
    b.setInputsInline(true);
    b.setOutput(true, 'Number');
    b.setStyle('list_blocks');
    b.setTooltip('リストの、その番号の値（0番から数える。A=0番, B=1番…）');
  });

  // カテゴリの見た目：左の線のかわりに Scratch 風の丸いアイコン
  class RoundCategory extends B.ToolboxCategory {
    addColourBorder_(colour) {
      if (this.iconDom_) this.iconDom_.style.background = colour;
    }
    createIconDom_() {
      const s = document.createElement('span');
      s.className = 'cat-dot';
      return s;
    }
  }
  B.registry.register(B.registry.Type.TOOLBOX_ITEM, B.ToolboxCategory.registrationName, RoundCategory, true);

  window.HP_BLOCKS = { ctx, theme, C };
})();
