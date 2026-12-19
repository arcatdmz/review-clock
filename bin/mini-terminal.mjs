// Shared source: mini-tool-design-system/terminal/mini-terminal.ts
import { styleText, stripVTControlCharacters } from 'node:util';
function display(stream) {
    if (!stream.isTTY || process.env.TERM === 'dumb' || process.env.CI || process.argv.some((a)=>/^--(?:jsonl?|csv|ndjson|quiet|porcelain|format)(=|$)/.test(a))) return;
    return {
        width: Math.max(20, Math.min(stream.columns || 80, 100)),
        color: !process.env.NO_COLOR && !process.argv.includes('--no-color') && stream.hasColors()
    };
}
function paint(d, tone, text) {
    return d.color ? styleText(tone, text, {
        validateStream: false
    }) : text;
}
function cells(text) {
    let n = 0;
    for (const ch of stripVTControlCharacters(text)){
        if (/\p{Mark}/u.test(ch)) continue;
        n += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff01-\uff60]|\p{Emoji_Presentation}/u.test(ch) ? 2 : 1;
    }
    return n;
}
function wrap(text, width, indent = '  ') {
    const lines = [];
    let row = indent;
    for (const word of text.trim().split(/\s+/)){
        if (row.trim() && cells(row) + cells(word) + 1 > width) {
            lines.push(row);
            row = '      ';
        }
        row += (row.trim() ? ' ' : '') + word;
    }
    lines.push(row);
    return lines.join('\n');
}
const headings = {
    usage: '使い方',
    commands: 'コマンド',
    options: 'オプション',
    examples: '実行例',
    required: '必須項目',
    arguments: '引数',
    notes: '補足',
    example: '実行例'
};
export function renderHelp(name, purpose, example, source, d = display(process.stdout)) {
    if (!d) return source;
    const lines = stripVTControlCharacters(source).trim().split(/\r?\n/);
    if (lines[0]?.toLowerCase().replace(/ /g, '-') === name || lines[0] === name + '-cli') lines.shift();
    const result = [
        '',
        '  ' + paint(d, 'cyan', name),
        wrap(purpose, d.width)
    ];
    const section = (label)=>result.push('', '  ' + paint(d, 'bold', label));
    if (example) {
        section('すぐに使う');
        result.push(paint(d, 'green', wrap(name + ' ' + example, d.width, '    ')));
    }
    let title = '';
    for (const line of lines){
        let text = line.trim();
        if (!text) continue;
        const prefix = /^(Usage|Options|Commands|Arguments|Examples?|Notes|Required):\s*/i.exec(text);
        if (prefix || /[:：]$/.test(text) && text.length < 48 && !/^\s/.test(line)) {
            title = prefix ? headings[prefix[1].toLowerCase()] : text.slice(0, -1);
            section(title);
            if (!prefix) continue;
            text = text.slice(prefix[0].length);
            if (!text) continue;
        }
        if (!title) {
            title = '使い方';
            section(title);
        }
        const pair = /^(.+?)\s{2,}(.+)$/.exec(text);
        const indent = /^\s{5,}/.test(line) ? '      ' : '    ';
        const body = pair && cells(pair[1]) <= 26 && cells(pair[2]) + 33 <= d.width ? '    ' + pair[1] + ' '.repeat(29 - cells(pair[1])) + pair[2] : wrap(text, d.width, indent);
        result.push(body.replace(/^(\s*)([\w-]+)|(--[a-z][\w-]*)/gm, (_, space, cmd, flag)=>flag ? paint(d, 'cyan', flag) : space + paint(d, 'bold', cmd)));
    }
    return result.join('\n') + '\n';
}
const roles = {
    ready: [
        'green',
        '✓'
    ],
    progress: [
        'cyan',
        '›'
    ],
    warning: [
        'yellow',
        '!'
    ],
    error: [
        'red',
        '×'
    ]
};
export function message(state, text, d = display(state === 'ready' ? process.stdout : process.stderr)) {
    if (!d || /^\s*[[{]/.test(text)) return text;
    const [tone, mark] = roles[state];
    return '  ' + paint(d, tone, mark) + '  ' + text.replace(/\n(?!$)/g, '\n     ');
}
