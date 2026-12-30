// Kapps: bandeira do país no Relatives e no Standings. SÓ isso.
// Trechos extraídos do mod do Canedaaa (https://github.com/Canedaaa/KAPPS-UPDATE, release v5.8).
// Tabela de países e bandeiras de reserva conforme o irdashies (https://github.com/PHzeraH/irdashies, MIT).
// Ficou de fora todo o resto: tema, widgets novos, combustível, SOF, voltas, desempenho etc.
// Uso: Kapps.exe (como Node) bandeirinha.js <caminho do app.asar> [--check]   (--check não grava nada)
process.noAsar = true;
const fs = require('fs');
const path = require('path');
const vm = require('vm');


function findAsar() {
  const explicit = process.argv[2];
  if (explicit) return explicit;
  const base = path.join(process.env.LOCALAPPDATA || '', 'kapps');
  if (!fs.existsSync(base)) throw new Error(`Could not find ${base}. Pass the app.asar path as an argument.`);
  const versionDirs = fs.readdirSync(base).filter((n) => /^app-\d/.test(n));
  if (!versionDirs.length) throw new Error(`No app-* folder found under ${base}.`);
  // Compare version numbers component-by-component as integers. A plain lexicographic sort
  // gets this wrong (it ranks 1.24.9 above 1.24.38, and 1.9.0 above 1.24.38) — which used to
  // be harmless because only one app-* folder ever existed, but Squirrel leaves the previous
  // version's folder in place after an update, so picking the right one now actually matters.
  const versionOf = (n) => n.slice(4).split('.').map((x) => parseInt(x, 10) || 0);
  versionDirs.sort((a, b) => {
    const [va, vb] = [versionOf(a), versionOf(b)];
    for (let i = 0; i < Math.max(va.length, vb.length); i++) {
      if ((va[i] || 0) !== (vb[i] || 0)) return (va[i] || 0) - (vb[i] || 0);
    }
    return 0;
  });
  const latest = versionDirs[versionDirs.length - 1];
  return path.join(base, latest, 'resources', 'app.asar');
}

function readAsar(asarPath) {
  const fd = fs.openSync(asarPath, 'r');
  const readU32 = (offset) => {
    const b = Buffer.alloc(4);
    fs.readSync(fd, b, 0, 4, offset);
    return b.readUInt32LE(0);
  };
  const outerPayloadSize = readU32(0);
  if (outerPayloadSize !== 4) throw new Error('Unrecognised asar header — not a standard Electron asar file.');
  const M = readU32(8);
  const L = readU32(12);
  const jsonBuf = Buffer.alloc(L);
  fs.readSync(fd, jsonBuf, 0, L, 16);
  const header = JSON.parse(jsonBuf.toString('utf8'));
  const paddedL = Math.ceil(L / 4) * 4;
  const dataStart = 16 + paddedL;

  const files = {}; // relPath -> Buffer
  function walk(node, relPath) {
    if (node.files) {
      for (const name of Object.keys(node.files)) walk(node.files[name], path.posix.join(relPath, name));
      return;
    }
    if (node.unpacked) return;
    const size = parseInt(node.size, 10);
    const offset = parseInt(node.offset, 10);
    const buf = Buffer.alloc(size);
    if (size > 0) fs.readSync(fd, buf, 0, size, dataStart + offset);
    files[relPath] = buf;
  }
  walk(header, '');
  fs.closeSync(fd);
  return { header, files };
}

function writeAsar(header, files, outPath) {
  const chunks = [];
  let runningOffset = 0;
  function walk(node, relPath) {
    if (node.files) {
      for (const name of Object.keys(node.files)) walk(node.files[name], path.posix.join(relPath, name));
      return;
    }
    if (node.unpacked) return;
    const buf = files[relPath];
    if (!buf) throw new Error(`Missing file data for ${relPath}`);
    node.size = buf.length;
    node.offset = String(runningOffset);
    delete node.integrity;
    runningOffset += buf.length;
    chunks.push(buf);
  }
  walk(header, '');

  const jsonBuf = Buffer.from(JSON.stringify(header), 'utf8');
  const L = jsonBuf.length;
  const paddedL = Math.ceil(L / 4) * 4;
  const jsonPadded = Buffer.concat([jsonBuf, Buffer.alloc(paddedL - L)]);
  const M = 4 + paddedL;
  const header2 = Buffer.alloc(4 + M);
  header2.writeUInt32LE(M, 0);
  header2.writeUInt32LE(L, 4);
  jsonPadded.copy(header2, 8);
  const outer = Buffer.alloc(8);
  outer.writeUInt32LE(4, 0);
  outer.writeUInt32LE(header2.length, 4);
  fs.writeFileSync(outPath, Buffer.concat([outer, header2, ...chunks]));
}

function mustReplace(str, from, to, label) {
  const count = str.split(from).length - 1;
  if (count !== 1) {
    throw new Error(
      `Expected exactly one occurrence of the ${label} anchor text, found ${count}. ` +
      `This Kapps version's code doesn't match what this patch expects - aborting without changing anything.`
    );
  }
  return str.split(from).join(to);
}

const FLAIR_MAP =
  '{3:"af",4:"ax",5:"al",6:"dz",7:"as",8:"ad",9:"ao",10:"ai",11:"aq",12:"ag",13:"ar",14:"am",15:"aw",16:"au",17:"at",18:"az",19:"bs",20:"bh",21:"bd",22:"bb",23:"be",24:"bz",25:"bj",26:"bm",27:"bt",28:"bo",29:"ba",30:"bw",31:"br",32:"vg",33:"bn",34:"bg",35:"bf",36:"bi",37:"kh",38:"cm",39:"ca",40:"cv",41:"ky",42:"cf",43:"td",44:"cl",45:"cn",46:"cx",47:"cc",48:"co",49:"km",50:"ck",51:"cr",52:"hr",53:"cy",54:"cz",55:"cd",56:"dk",57:"dj",58:"dm",59:"do",60:"ec",61:"eg",62:"sv",63:"gq",64:"er",65:"ee",66:"et",67:"fk",68:"fo",69:"fj",70:"fi",71:"fr",72:"gf",73:"pf",74:"ga",75:"gm",76:"ge",77:"de",78:"gh",79:"gi",80:"gr",81:"gl",82:"gd",83:"gp",84:"gu",85:"gt",86:"gg",87:"gn",88:"gw",89:"gy",90:"ht",91:"hn",92:"hk",93:"hu",94:"is",95:"in",96:"id",97:"iq",98:"ie",99:"im",100:"il",101:"it",102:"ci",103:"jm",104:"jp",105:"je",106:"jo",107:"kz",108:"ke",109:"ki",110:"kw",111:"kg",112:"la",113:"lv",114:"lb",115:"ls",116:"lr",117:"ly",118:"li",119:"lt",120:"lu",121:"mo",122:"mk",123:"mg",124:"mw",125:"my",126:"mv",127:"ml",128:"mt",129:"mh",130:"mq",131:"mr",132:"mu",133:"yt",134:"mx",135:"fm",136:"md",137:"mc",138:"mn",139:"me",140:"ms",141:"ma",142:"mz",143:"na",144:"nr",145:"np",146:"nl",148:"nc",149:"nz",150:"ni",151:"ne",152:"ng",153:"nu",154:"nf",155:"mp",156:"no",157:"om",158:"pk",159:"pw",160:"ps",161:"pa",162:"pg",163:"py",164:"pe",165:"ph",166:"pn",167:"pl",168:"pt",169:"pr",170:"qa",171:"cg",172:"re",173:"ro",174:"rw",175:"sh",176:"kn",177:"lc",178:"pm",179:"vc",180:"bl",181:"mf",182:"ws",183:"sm",184:"st",185:"sa",186:"sn",187:"rs",188:"sc",189:"sl",190:"sg",191:"sk",192:"si",193:"sb",194:"so",195:"za",196:"gs",197:"kr",198:"es",199:"lk",200:"sr",201:"sj",202:"sz",203:"se",204:"ch",205:"tw",206:"tj",207:"tz",208:"th",209:"tl",210:"tg",211:"tk",212:"to",213:"tt",214:"tn",215:"tr",216:"tm",217:"tc",218:"tv",219:"ug",220:"ua",221:"ae",222:"gb",223:"us",224:"uy",225:"uz",226:"vu",227:"va",228:"ve",229:"vn",230:"vi",231:"wf",232:"eh",233:"ye",234:"zm",235:"zw",236:"gb-eng",237:"gb-sct",238:"gb-wls",239:"gb-nir",240:"bq",241:"cw",242:"sx",243:"sy"}';

const FLAG_URL_PREFIX = 'https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.3.2/flags/4x3/';

const FLAG_URL_SUFFIX = '.svg';

// Logo do iRacing para país desconhecido (irdashies, MIT, Copyright (c) 2024 Tarik Alani)
const IRACING_ICON_DATA_URI =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OTUuNzMgMzcxLjgiPjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik0yMi40Myw3Ljc0bDMuMTUsMTEuNTRhMjAsMjAsMCwwLDAsMSw1LjM4bC0uNzgsMS40OGMtMy43MiwxLjQyLTYuMzEsNC42NC04LjY5LDcuNTgtNSw2LjQxLTUuODYsOC4yLTQsMTIuNTZhMjIuNzUsMjIuNzUsMCwwLDEsLjg4LDIuMjIsMjEuMzcsMjEuMzcsMCwwLDEsMSw1LjI1Yy4zNywzLjQzLjc5LDcuMzIsNi4wOCw5LjY0YTYuMjIsNi4yMiwwLDAsMCwyLjQxLjQ5LDYuMzksNi4zOSwwLDAsMCw0LjUyLTJjLjE2LjQxLjMxLjgyLjQ4LDEuMjQuNjIsMS42MiwxLjI4LDMuMzMsMi4wNiw1LjQ1bC4zNC42Ny4zLjM4YzIsMi42Miw1LjEzLDYuNTksOS4yNyw2LjU5YTYuMTYsNi4xNiwwLDAsMCwxLjYtLjIxYzEuODcuMSwyLjYyLjkzLDMuNCwzLjc5LTEuMDYsNS4wNS0uMDUsNi43NiwyLjQxLDkuMjguNDUuNDYsMSwxLDEuNTUsMS42OS40My43Mi44NCwxLjU0LDEuMjQsMi4zNCwxLDEuOTMsMS44MywzLjYyLDMuMDksNC42NC4xNi4xNy4zOC4zNy42MS41OUEyMS42NiwyMS42NiwwLDAsMSw1Ni4xMSwxMDBjMS44NiwyLjI3LDMuNDUsNC42MSw1LjEzLDcuMDlzMy4zNiw1LDUuMzQsNy4zOGwuMjMuMjkuMy4yMmM3LDUuMzEsMTAuNiw5LDEyLjc0LDEzLjExbC4xMy4yMy4xNi4yMmMzLjU5LDQuNjksNi4zNiw4LjYzLDguOCwxMi4xMSw1LjA5LDcuMjUsOC44LDEyLjUzLDE1LjExLDE3LjQ3YTI3LjI2LDI3LjI2LDAsMCwwLDMsMy4zOWMxLjcsMS43NCwzLjE3LDMuMjMsMy4zOSw1LjEuODgsOC40NywxMiwxOC44NywyMC44NSwyNy4yM2wzLjI2LDMuMDhhMjMwLjI5LDIzMC4yOSwwLDAsMCwzOC4xOSwzMC43NGM3Ljg1LDIxLjYsMjQuNjcsNzQuNTYsMjAuNjIsMTIxLjczLTEuMjcsNC45MS0yLjI5LDkuNTUtMy4yNywxNC4wNS0uNTUsMi41Mi0xLjExLDUtMS43MSw3LjY0bDMsLjY5SDMyMi41M2wzLS41NWMtLjUzLTIuODctMS4xMi01Ljc1LTEuNzItOC42MmwtLjE2LS43N2EyNS45MSwyNS45MSwwLDAsMC0uNzQtMywxMS45MywxMS45MywwLDAsMS0uNjMtMy4wOSw1LjU5LDUuNTksMCwwLDEsLjQ2LTEuMDUsOSw5LDAsMCwwLDEuMTEtMy4zMWMxLjg0LTI3LDcuNTctNDcuNjQsMTMuNjMtNjkuNSwzLTEwLjcyLDYuMDYtMjEuODEsOC42NS0zMy43NS4zLTEuNDQuNjEtMi44NS45MS00LjE5YTUwLjgsNTAuOCwwLDAsMCwxLjUyLTguNjZxMS45NS0xLjI2LDMuODUtMi40NmM3LjM4LTQuNjYsMTQuMzUtOS4wNiwxOS42MS0xOC4zMywxNC42Ni0xMC44MSwyMi40NS0yMC41NywyNC40LTMwLjU2YTIwLjE1LDIwLjE1LDAsMCwxLDQuNzItMi40MmM0LjI2LTEuNzcsMTAtNC4xNiwxMC42My0xMS41OSw0LjI1LTQuMzcsNy4xNC04LjQzLDguMjUtMTQuMTYsMS40Ny0xLjg3LDMtMy43OCw0LjYyLTUuNjgsNS4zOC02LjQ3LDEwLjQ4LTEyLjYyLDExLjcxLTE3Ljc4QzQ0NCwxMjYuNjcsNDUxLDEyMS4yMiw0NDksMTEzLjU4YTE0LjI2LDE0LjI2LDAsMCwwLDYuMzQtMTMuMjksMjMuMjEsMjMuMjEsMCwwLDEsNS4xOS0zYzMuMDctMS40Niw2LjI1LTMsOC02LC41MS0uNjUsMS44My0yLjE3LDMuMTQtMy42OCwyLjE4LTIuNDksMi4xMy01LjY0LDMuMzgtOC42OHYtMTVjLTIuMDctNS41Ni0yLjItMTAuNjUtNi4yOC0xMy43OWE3LDcsMCwwLDAtMi4zLTEuMjdBOTEuODQsOTEuODQsMCwwLDEsNDY5LDM5LjQ4Yy40OS0xLjYsMS0zLjE5LDEuNC00LjczLDMuMzEtNS4zNSwzLjcxLTkuNzQsMS4xNy0xMy4wNmwtLjE1LS4xOS0uMTctLjE2YTcsNywwLDAsMC00Ljg0LTIuMThjLTQuMzEsMC03LjIyLDQuNTEtMTAuNjUsMTAuNTRDNDU1LDMxLjMzLDQ1NCwzMy40MSw0NTMsMzUuNTVjLTEuMjgsMi44MS0yLjYsNS43MS0zLjc0LDcuODRhNjUuNTMsNjUuNTMsMCwwLDAtNi42MSwxMC43NGMtNC4yNiw0Ljc1LTguNzIsMTIuMjgtOS4xOSwxOC40OC0uNTIuNzQtLjkzLDEuNDEtMS4zLDJhMTMuNDEsMTMuNDEsMCwwLDEtLjk1LDEuNDMsNi4wNiw2LjA2LDAsMCwwLS43NSwwLDYuMTgsNi4xOCwwLDAsMC00Ljg5LDIuNWwtLjQ3LjU4LS4xNi43M2E4LjQsOC40LDAsMCwxLS44OSwyLjEzbC0uMzIuNjJjLTYuMzQsMC05LjM5LDcuNDEtMTAuNjksMTEuMjNsLS4zNC4xNGMtMiwuOS00LjI4LDEuOS01LjI5LDMuNjZhMTMuNzcsMTMuNzcsMCwwLDAtMi4wNiwyLjQ0LDkuMiw5LjIsMCwwLDEtMSwxLjI2Yy0zLjYyLjg0LTUuMzUsMy43Mi02LjY0LDUuODdhMTguNDcsMTguNDcsMCwwLDEtMS40MiwyLjE0Yy0yLjU2LDEuMjUtNC40NCwzLjg1LTYuMDUsNi42OS0zLjkxLDEtNi44OSw1LjE3LTguMzEsOC4wNi00LjkzLDMuMS03LjQ5LDUuODQtOS41MiwxMC4zMWExOC4xMywxOC4xMywwLDAsMC0xMi41OCw4LjUyYy00LjQyLDIuOTEtOS42NCw3LjY3LTEyLjE3LDEzLTQuNDYsMy4yNC03LjQ3LDcuNTQtMTEuNzEsMTQuMjlhMjIuMTgsMjIuMTgsMCwwLDAtNy0xLjExLDI1Ljc2LDI1Ljc2LDAsMCwwLTksMS42OWMtMy4xMi0uNzItNi4xMy0xLjMzLTktMS44N2ExLjI5LDEuMjksMCwwLDEsLjA2LTEuNzhsLjUxLS43OFYxNTguOWwwLDBjMS41MS01LjM5LDMtMTAuNzgsNC41NC0xNi4zNSwzLjc4LTkuMzksNC42NS0xOC44LDIuNzktMzAuNDVhNTYuMzksNTYuMzksMCwwLDAtNC40NS0yNi43MWwtLjMzLS43Ny0uNjctLjQ5Yy0xMS4xNC04LjE2LTI1Ljc5LTEzLjQ1LTM3LjM5LTEzLjUxYTg1LjMxLDg1LjMxLDAsMCwwLTEwLjY2LS43Miw1Mi45LDUyLjksMCwwLDAtMjYuMzMsNi41NWMtMi44MiwxLjYzLTUuNTQsMy40OS04LjE3LDUuMjlzLTUuMTIsMy40OS03LjU1LDQuOTFjLTQuODgsMi40NS04LjU5LDkuNTUtMTIuNTIsMTcuMDctMS42NywzLjIxLTMuNCw2LjUyLTUuMDksOS4xNWwtLjEyLjE3LS4wOS4yYy0zLjA3LDYuNi0zLjY3LDExLTEuOTIsMTMuNzJhNS41Myw1LjUzLDAsMCwwLDQuODQsMi40OSw5LjgxLDkuODEsMCwwLDAsMy4xOC0uNThjLS4xNCwxLjc4LS42MSw0LjQtLjkzLDYuMTctLjI2LDEuNDQtLjUyLDIuODktLjcyLDQuMjQtMy4xLDIuNzMtNS44Nyw3LjQ5LTQsMTUuNDJsLjEuMzJjMS4zMywzLjY5LDIuMzksNy4xNywxLjc5LDExLjc2bC0xLjQyLjY3Yy0yLjY0LTEuNDItNS4wNy0yLjYzLTcuNzItMy44NmwtLjI3LS4xMi0uMjgtLjA3YTIwLjU4LDIwLjU4LDAsMCwwLTUtLjY2LDE3LjE1LDE3LjE1LDAsMCwwLTQuOTMuNzIsMTQuMDYsMTQuMDYsMCwwLDAtMTAuNC00LjM3Yy0uNTcsMC0xLjEyLDAtMS42OC4wN2wtNS45MS00Ljc4Yy0uOTEtOS42My02LjQtMTUuODktMTQuOTQtMTdhNDguNDgsNDguNDgsMCwwLDAtNS4yNC0zLjA4Yy0xLjI2LS42Ny0yLjQ3LTEuMzEtMy42Ni0yLjA2di01LjgxbC0uMTUtLjQ2Yy0xLjUzLTQuODEtNC4yMy0xMC4wOS0xMi42MS0xMi44MWwtLjYxLS4xOS0uNjMuMDYtLjQ1LDBjLTEuODYsMC0yLjgzLTEuNC00LjkxLTUuMTEtLjY0LTEuMTMtMS4zMS0yLjMyLTIuMDgtMy40OWwtLjI0LS4zOS0uMzUtLjI5Yy0yLTEuNjMtMy44Ni0zLjM3LTUuNzctNS4xLTIuMjMtMi00LjUyLTQuMTEtNi44Ni02YTIxLjcxLDIxLjcxLDAsMCwwLTQuNjgtNC4zMkExNS43MiwxNS43MiwwLDAsMSwxMDMuNjEsODVsLS40My0uNjRMMTAyLjUsODRhMTYuNDksMTYuNDksMCwwLDEtMy4wOC0yLjI5LDIzLjYzLDIzLjYzLDAsMCwwLTQuMDctM2MtLjMxLS40My0uNzYtMS4xOS0xLjExLTEuNzhhMjMuNDQsMjMuNDQsMCwwLDAtMy44Ny01LjI0LDguMjcsOC4yNywwLDAsMC01LjY2LTJjLS4yNS0uMzctLjQ5LS42OS0uNzEtMUEyNi43MiwyNi43MiwwLDAsMSw4Mi4yNyw2NmwtLjMtLjUzLS40OS0uMzdjLTMuMTMtMi40My02LjMyLTQuNzQtOS4xNi02Ljc5LTEuNjUtMi4wOS0zLjM2LTQuMTItNS4xLTYuMTdsLTIuNi0zLjA5LS4yOS0uMjFjLTEuMDYtLjgtMi4wOC0xLjU5LTMuMS0yLjM5LS44MS0uNjMtMS42MS0xLjI2LTIuNDQtMS44OWExMjEuOTIsMTIxLjkyLDAsMCwwLTcuNjMtMTJBOTcsOTcsMCwwLDEsNDUsMjIuODZsLS4xMS0uMjItLjE1LS4xOWE4LjQ1LDguNDUsMCwwLDEtMS4zOS0zLjU5LDE0Ljc5LDE0Ljc5LDAsMCwwLTIuMS01LjQyTDM3LjksNy4xMUMzNi42OCw0Ljc0LDM1LjI0LDIuNywzNCwuMzJMMzAsMEgyNy4yNGMtMi45Mi42Ni00LjQ5LDIuMi00LjQ5LDQuNDlabTE4OSwxMTQuNDJjMS0xLjMyLDMuNDQtMy4xMiw0LjY0LTMuMjFhOTUsOTUsMCwwLDEsOS42My0uNTRjOSwwLDIxLjYzLDEuNDQsMzkuNzEsMTIuNzIsNi4xNiwzLjQ3LDExLjczLDYuMzYsMTcuNDIsNi40NGExNS4zNCwxNS4zNCwwLDAsMS02LjI2LDMuMmMtMTEuNzIuNjUtMjEuMjksMS0yOS4yNiwxLTIzLjQyLDAtMjkuMTMtMi44OS0zMC41MS00LjE4QTY1LjA5LDY1LjA5LDAsMCwwLDIxOCwxMzBjLjE4LTEuNDkuMzUtMi45NC41OS00LjMxbC42Mi0zLjU5aC0zLjY0YTcuMjcsNy4yNywwLDAsMC0yLjYuMzdsLS40My4xNXYtLjMzQTkuMjYsOS4yNiwwLDAsMSwyMTEuNCwxMjIuMTZaIi8+PHBhdGggZmlsbD0iIzFhNDI4YSIgZD0iTTIxMS4zOCwxNzBjNC4zNiwyMC40Myw0Mi40MSwxMS44Nyw4MS41MSwxLjIyLTE2LjQxLDcuNjktMzMuMzQsMTUuOS01NS4zMywxNS4zOC0xOS41NS0uMzYtMzAuMzctNS40MS0yNi4xOC0xNi42TTQ3NS4wOSwwSDMwYy4zNSwwLC41My4xOC44OC4zNSwxLjQ2LDIuNzMsMi44Niw1LjQ0LDQuMjYsOC4xNkwzOC41OCwxNWMyLjI3LDMuMzEsMS4yMyw1Ljk0LDMuNjcsOS4yNSwzLjMyLDYuNDYsMTAuMTMsMTQuNDksMTQuMTQsMjIuMzQsMi4wOSwxLjU4LDQsMy4xNCw2LjExLDQuNzEsMi42MiwzLjE0LDUuMjMsNi4xMSw3LjY3LDkuMjUsMy4xNSwyLjI3LDYuMjksNC41NCw5LjQ0LDdDODEsNzAsODEuNTMsNzAuMzQsODMuMSw3Mi43OWMxLjM5LDAsMy40OC0uMzUsNS4yMywxLjIxLDIuMDksMS45MiwzLjg0LDUuOTMsNSw3LjE3LDMuMTUsMS41Niw0LjcyLDQsNy42OCw1LjU4LDIuMSwzLjE0LDYuNDYsNC44OCw4LjU3LDgsNC4zNSwzLjUsOC41NCw3LjY5LDEyLjkxLDExLjM0LDMuMzIsNS4wNyw0LjcsMTAuNDgsMTAuMjksMTAsNywyLjI3LDkuMjUsNi40NiwxMC42NSwxMC44NHY3YzMuNjcsMi42Miw3LjM0LDMuODQsMTAuODIsNi40Niw4LjMzLjcsMTIuNyw2LjgsMTMuMTIsMTUuNTdsNy45Myw2LjRjNC0uNSw4LjE0LS4yOSwxMi4xMiw0LjcyYTE0LjkyLDE0LjkyLDAsMCwxLDEwLjEyLS42OGMzLDEuNDEsNS44MiwyLjgyLDguOTIsNC41Mmw0LjI3LTJjMS4yMy02LjIxLS4xNC0xMC42My0xLjY3LTE0Ljg5LTEuNC01Ljc2LS4xNy0xMC4xMiwzLjg0LTEzLjA4LjY5LTUuNzgsMy4xNC0xNC4zMiwxLTE1LjU0YTQuNDgsNC40OCwwLDAsMSwxLjU3LS4xOWMtLjY5LDQtLjg3LDguNzQtMi4wOSwxMi45MywyLjgsNy42NywzMi4yOSw3LjUsNjMuNTMsNS43Niw2LjQ2LTEuNTgsMTIuMDUtNi40NSw5LjQzLTkuNzctNi4xMSwxLjc0LTEyLjc1LTEuNzYtMTkuNTUtNS41OS0yMS44Mi0xMy42Mi0zNy0xNC01MS4xNC0xMi41Ni00LjE5LjM0LTEzLjI2LDkuMDctMy4zMSw5LjQyaC0uMThjLTUuMDYsMi40NC05LjQzLDEuMjItMy44NC0xMC44Miw1LjQxLTguMzksMTAuNDgtMjIuMTcsMTYuNDEtMjUuMTQsNS40MS0zLjE0LDEwLjQ3LTcuMTYsMTUuODgtMTAuMjksMTAuMTItNS40MSwyMC40My03LjM0LDM1LjI2LTUuNDEsMTEuODcsMCwyNiw1Ljc1LDM1Ljc4LDEyLjkxLDMuODMsOC45LDQuNywxNi45Myw0LjE5LDI1LjY2LDEuNTYsOS42LDEuNTYsMTktMi42MywyOS4zMi0xLjU2LDUuNzctMy4xMywxMS4zNC00LjcxLDE2LjkzdjdjLTEuNCwyLjEtMS4yMiw0LjE5Ljg4LDYuMjksMy42Ni43LDcuMTUsMS4zOSwxMC44MSwyLjI2LDUuOTQtMi40NCwxMS43LTIuNDQsMTYuOTMsMCw0Ljg5LTcuODUsOC0xMi43NCwxMi45My0xNiwyLjA5LTUuMDcsNy4zMi0xMCwxMi0xMi45MSwyLjYyLTUuMjQsOC4wNS03LjUxLDEyLjQtNy44NywxLjkyLTQuODksNC03LjUsOS43Ny0xMSwxLjM5LTMuMzIsNC43MS03LjUxLDcuODYtNy4zMywxLjU2LTMsMy40OS02LjExLDUuOTMtNywyLjYxLTIuNjEsMy4zMi03LjE1LDcuNTEtNy42OCwxLjkxLTEuMiwyLjQ0LTMuMyw0LjM1LTQuNy4xOC0xLjQsNC0yLjYyLDUuNi0zLjQ5LDIuNDQtNy42OSw1Ljc1LTExLjcxLDEwLjI5LTEwLDAtMS43NiwxLjU4LTMuMTUsMi4xLTUuNTlhMy4xMSwzLjExLDAsMCwxLDQtMWMyLjEtMS4yMSwyLjQ0LTMsNC41NC01Ljc1LDAtNS43Niw0LjcyLTEzLjQzLDguNzMtMTcuOEE2My4zLDYzLjMsMCwwLDEsNDUxLjg5LDQ1YzIuMDktMy44NCw0LjcxLTEwLjEyLDYuNjMtMTQsNC4xOS03LjM0LDctMTEsMTAuNjUtNy41MXEyLjYxLDMuNC0xLjU4LDEwYy0xLjU2LDUuNzYtNCwxMi4yMS00LjUzLDE3LjgsNi42NC44OCw5LjYsMy40OSw5LjI0LDkuMjUuNTYuNTYsMS4xMSwxLjE2LDEuNiwxLjc1YTcuNzksNy43OSwwLDAsMSwuNS42MSwxMSwxMSwwLDAsMSwuNywxWm0tLjY5LDc5Ljc1cy0yLjM0LDIuNzktMy41NCw0LjExYy0xLjcxLDItMy40MywzLjg4LTQuODMsNS42OC0yLjQ1LDQuNTQtMTAuMTMsNS4wNi0xNCw5Ljc3LDEuNCw1LjA3LTEuNTcsMTAuNDgtNi44MSwxMi45MiwzLjQ5LDctMi42MiwxMS42OS0xMS42OCwxOC4zMi0uNTQsNS45NC05Ljc4LDE1LjM2LTE2LjQyLDIzLjkxLS44Nyw1LjQyLTMuNDksOS4yNi04LjM4LDE0LjE0LDAsMTAtMTAuNjQsOC45LTE1LjE3LDEzLjc5LTEuNTgsMTAuMy0xMC4zMSwyMC4wNy0yMy45MSwzMC02LjEyLDExLjE3LTE1LDE1LTI0LjI3LDIxLjI5LjUyLDIuNDQtMSw3Ljg1LTIuMjcsMTMuNzktNy42OCwzNS40My0xOS41NSw2Mi42Ny0yMi4zMywxMDMuNjgtLjE4LDEuNTctMS41OCwyLjk1LTEuNTgsNC41MywwLDIuMjcsMSw0LjM3LDEuNCw2LjY0LjY1LDMuMTUsMS4zMiw2LjMxLDEuODksOS40Nkg0NzUuMVY3OC44OWwtLjcuODYiLz48cGF0aCBmaWxsPSIjZTEyNTFiIiBkPSJNMTc1LjI1LDIyNS42OGEyMjcuNTMsMjI3LjUzLDAsMCwxLTM4LjU3LTMwLjljLTguMi03Ljg2LTIyLjM0LTIwLjA2LTIzLjIxLTI4LjQ0LS41My00LjU1LTQuODktNi44Mi03LjE3LTEwLjMxLTkuMDgtNy0xMi4zOC0xNC40OC0yMy43My0yOS4zMkM4MC4xMiwxMjIsNzYuMTEsMTE4LDY5LDExMi41OGMtMy44My00LjcyLTYuNjItOS43OC0xMC40Ny0xNC40OGEzNi4wOSwzNi4wOSwwLDAsMC0yLjYxLTIuNjNDNTQuNjQsOTQuNiw1My40Myw5MS4yOCw1Miw4OWMtMy4xMy0zLjgzLTQuNy0zLjMyLTMuMzEtOS4yNC0uODctMy40OS0yLjEtNi44Mi03LTYuODItMy4xNCwxLjI0LTYuMjgtMy04LjE5LTUuNDEtMS45My01LjIzLTMuMTUtOC00Ljg5LTEzLjA4LTEuMDUsNC0zLjMxLDcuMzMtNi4yOSw2LjEtNS41OC0yLjQ0LTMuMTQtNi44LTUuNDEtMTMuMDktMS43NC01LjIzLTMuNDgtNCwyLjYyLTExLjg3LDMuNjYtNC41NCw2LjI4LTcuMzMsMTAuODItNy4xNSwwLTMuNjctMS43NC01Ljk0LTEuNzQtOS42MUwyNS40OSw3LjMzYzAtMy40OS4xOC02LjQ2LDEuNzUtNy4zM0gwVjM3MS44MUgxOTEuMzVjMS43LTcuMzQsMy0xNC4yMSw1LTIxLjg2LDMuNDktMzkuOC03LjY5LTg3LjYyLTIxLjEyLTEyNC4yNyIvPjwvc3ZnPg==';

const CHIP_FLAG_DATA_URI =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2MCAzMCI+PHJlY3Qgd2lkdGg9IjYwIiBoZWlnaHQ9IjMwIiBmaWxsPSIjQjIyMjM0Ii8+PHJlY3QgeT0iMi4zMSIgd2lkdGg9IjYwIiBoZWlnaHQ9IjIuMzEiIGZpbGw9IiNmZmYiLz48cmVjdCB5PSI2LjkyIiB3aWR0aD0iNjAiIGhlaWdodD0iMi4zMSIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjExLjU0IiB3aWR0aD0iNjAiIGhlaWdodD0iMi4zMSIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjE2LjE1IiB3aWR0aD0iNjAiIGhlaWdodD0iMi4zMSIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjIwLjc3IiB3aWR0aD0iNjAiIGhlaWdodD0iMi4zMSIgZmlsbD0iI2ZmZiIvPjxyZWN0IHk9IjI1LjM4IiB3aWR0aD0iNjAiIGhlaWdodD0iMi4zMSIgZmlsbD0iI2ZmZiIvPjxyZWN0IHdpZHRoPSIyNCIgaGVpZ2h0PSIxNi4xNSIgZmlsbD0iIzNDM0I2RSIvPjwvc3ZnPg==';

const OLD_DEFAULT_COLUMNS = '"gain","car-number","name","car-manufacture","ratings","gap","int","lap-time","tyre-compound","joker","pit","gain-history"';

const NEW_DEFAULT_COLUMNS = '"gain","car-number","name","country-flag","car-manufacture","ratings","gap","int","lap-time","tyre-compound","joker","pit","gain-history"';

function patchDefaultColumns(src, label) {
  return mustReplace(src, OLD_DEFAULT_COLUMNS, NEW_DEFAULT_COLUMNS, label + ' default columns');
}

function patchWorker(src) {
  src = mustReplace(
    src,
    '"classIndex","position","gain","carNumber","name","carManufacture","srating"',
    '"classIndex","position","gain","carNumber","name","countryFlag","carManufacture","srating"',
    'worker.js mainKeys'
  );
  src = mustReplace(
    src,
    'n.driverInfo=e,n.name={}',
    `n.driverInfo=e,n.countryFlag=e.FlairID?(${FLAIR_MAP})[e.FlairID]||"global":"un",n.name={}`,
    'worker.js driver-mapping'
  );
  src = patchDefaultColumns(src, 'worker.js');
  return src;
}

function patchStandingsJs(src) {
  src = mustReplace(
    src,
    'r.classList.toggle("hidden",null==I)),this.dataContentEls.has("srating")',
    `r.classList.toggle("hidden",null==I)),this.dataContentEls.has("countryFlag")&&this.data._apply.countryFlag&&([I,C,r]=this.getApplyData("countryFlag"),r.classList.toggle("hidden",!I),I&&("global"===I?r.src="${IRACING_ICON_DATA_URI}":(function(u,el){var k=window.__kfRound=window.__kfRound||{};el.dataset.kfu=u;if(k[u]){el.src=k[u];return}el.src=u;var im=new Image;im.crossOrigin="anonymous";im.onload=function(){try{var w=80,h=60,c=document.createElement("canvas");c.width=w;c.height=h;var x=c.getContext("2d"),d=Math.round(w*.11);x.beginPath();x.moveTo(d,0);x.arcTo(w,0,w,h,d);x.arcTo(w,h,0,h,d);x.arcTo(0,h,0,0,d);x.arcTo(0,0,w,0,d);x.closePath();x.clip();x.drawImage(im,0,0,w,h);k[u]=c.toDataURL("image/png");el.dataset.kfu===u&&(el.src=k[u])}catch(e){}};im.src=u})(\`${FLAG_URL_PREFIX}${'$'}{I}${FLAG_URL_SUFFIX}\`,r),r.style.setProperty("border-radius","3px","important"),r.style.setProperty("clip-path","inset(0 round 3px)","important"),r.style.setProperty("overflow","hidden","important"))),this.dataContentEls.has("srating")`,
    'standings.js apply()'
  );
  src = patchDefaultColumns(src, 'standings.js');
  return src;
}

function patchIndexHtml(src) {
  return mustReplace(
    src,
    '\t\t\t\t<div class="name">\r\n\t\t\t\t\t<div class="content serif" data-column="name">',
    '\t\t\t\t<div class="country-flag">\r\n\t\t\t\t\t<img class="content hidden" data-column="country-flag" data-content="countryFlag" onerror="this.classList.add(\'hidden\')" />\r\n\t\t\t\t</div>\r\n\t\t\t\t<div class="name">\r\n\t\t\t\t\t<div class="content serif" data-column="name">',
    'index.html name column'
  );
}

function patchStandingsCss(src) {
  const rule = '.rows > .row.driver > .wrap > div.country-flag{width:var(--column-width-country-flag);display:flex;align-items:center;justify-content:center}.rows > .row.driver > .wrap > div.country-flag > .content{width:18px;height:auto;object-fit:contain;border-radius:3px!important;clip-path:inset(0 round 3px)!important;overflow:hidden!important;-webkit-mask-image:none!important;mask-image:none!important}';
  if (src.includes(rule)) throw new Error('standings.css already contains the country-flag rule — patch already applied?');
  return src + rule;
}

function patchSettingsJs(src) {
  // 1) Flat {className,name,width} registry used for the chip's initial metadata.
  src = mustReplace(
    src,
    '{"className":"car-manufacture","name":"carManufacture","width":35}',
    '{"className":"country-flag","name":"countryFlag","width":25},{"className":"car-manufacture","name":"carManufacture","width":35}',
    'settings.js flat column registry'
  );

  // 2) Module-4700-style per-variant width table (40 entries — one per size/style preset).
  const widths40 = Array.from({ length: 40 }, () => '25').join(',');
  src = mustReplace(
    src,
    '{"name":"carManufacture","width":[20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,27,35,41,20,25,33,37,20,26,35,39,20,26,33,37]}',
    `{"name":"countryFlag","width":[${widths40}]},{"name":"carManufacture","width":[20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,27,35,41,20,25,33,37,20,26,35,39,20,26,33,37]}`,
    'settings.js width-variant registry'
  );

  return src;
}

function patchSettingsCss(src) {
  const rule = `.atlas.driver.country-flag{width:25px;height:25px;background-color:#000;background-image:url(${CHIP_FLAG_DATA_URI});background-size:20px 10px;background-repeat:no-repeat;background-position:center;border-radius:2px}`;
  if (src.includes(rule)) throw new Error('settings.css already contains the country-flag chip rule — patch already applied?');
  return src + rule;
}

function patchMainProcessJs(src) {
  const widths40 = Array.from({ length: 40 }, () => '25').join(',');
  src = mustReplace(
    src,
    '{"name":"carManufacture","width":[20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,27,35,41,20,25,33,37,20,26,35,39,20,26,33,37]}',
    `{"name":"countryFlag","width":[${widths40}]},{"name":"carManufacture","width":[20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,27,35,41,20,25,33,37,20,26,35,39,20,26,33,37]}`,
    'index.js width-variant registry'
  );
  src = patchDefaultColumns(src, 'index.js');
  return src;
}

function patchRacingOverlayColumnWidths(src) {
  const widths40 = Array.from({ length: 40 }, () => '25').join(',');
  return mustReplace(
    src,
    '{"name":"carManufacture","width":[20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,27,35,41,20,25,33,37,20,26,35,39,20,26,33,37]}',
    `{"name":"countryFlag","width":[${widths40}]},{"name":"carManufacture","width":[20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,28,36,42,20,26,34,38,20,27,35,41,20,25,33,37,20,26,35,39,20,26,33,37]}`,
    'racing-overlay.js column-width table (country-flag)'
  );
}

function patchRelativesSharedSettings(src, label) {
  src = mustReplace(
    src,
    'showCarNumber:!0,showCarNumberMulticlass:!0,driverNameStyle:"0",driverNameFontStyle:"0",showPitBadge:!0',
    'showCarNumber:!0,showCarNumberMulticlass:!0,showCountryFlag:!0,driverNameStyle:"0",driverNameFontStyle:"0",showPitBadge:!0',
    label + ' relatives defaultSettings'
  );
  src = mustReplace(
    src,
    '"showCarNumber","showCarNumberMulticlass","driverNameStyle","driverNameFontStyle","showPitBadge"',
    '"showCarNumber","showCarNumberMulticlass","showCountryFlag","driverNameStyle","driverNameFontStyle","showPitBadge"',
    label + ' relatives urlKeys'
  );
  return src;
}

function patchRelativesJs(src) {
  src = patchRelativesSharedSettings(src, 'relatives.js');
  src = patchDefaultColumns(src, 'relatives.js (harmless shared copy)');
  src = mustReplace(
    src,
    'd.CarIsPaceCar||d.IsSpectator||(car.carNumber=`#${d.CarNumber}`),config.showManufactureLogo',
    `d.CarIsPaceCar||d.IsSpectator||(car.carNumber=\`#${'$'}{d.CarNumber}\`,car.countryFlagUrl="global"===(d.FlairID?(${FLAIR_MAP})[d.FlairID]||"global":"un")?"${IRACING_ICON_DATA_URI}":\`${FLAG_URL_PREFIX}${'$'}{d.FlairID?(${FLAIR_MAP})[d.FlairID]||"global":"un"}${FLAG_URL_SUFFIX}\`),config.showManufactureLogo`,
    'relatives.js driver-mapping countryFlagUrl'
  );
  src = mustReplace(
    src,
    '$scope.showCarNumber=config.showCarNumber||config.showCarNumberMulticlass,window.addEventListener("resize"',
    '$scope.showCarNumber=config.showCarNumber||config.showCarNumberMulticlass,$scope.showCountryFlag=null==config.showCountryFlag||config.showCountryFlag,window.addEventListener("resize"',
    'relatives.js $scope.showCountryFlag binding'
  );
  return src;
}

function patchRelativesIndexHtml(src) {
  return mustReplace(
    src,
    '\t\t\t<div ng-if="showCarNumber" ng-style="{\'color\': i.classColorText, \'background-color\': i.classColor}" class="car-number">\r\n\t\t\t\t<div ng-bind="i.carNumber"></div>\r\n\t\t\t</div>\r\n\t\t\t<div class="flex-horizontal flex-spacer driver-name">',
    '\t\t\t<div ng-if="showCarNumber" ng-style="{\'color\': i.classColorText, \'background-color\': i.classColor}" class="car-number">\r\n\t\t\t\t<div ng-bind="i.carNumber"></div>\r\n\t\t\t</div>\r\n\t\t\t<div ng-if="showCountryFlag && i.countryFlagUrl" class="country-flag">\r\n\t\t\t\t<img ng-src="{{i.countryFlagUrl}}" />\r\n\t\t\t</div>\r\n\t\t\t<div class="flex-horizontal flex-spacer driver-name">',
    'relatives/index.html row template'
  );
}

function patchRelativesCss(src) {
  const rule = '.country-flag{display:flex;align-items:center;justify-content:center;padding:0 .25em}.country-flag img{width:18px;height:auto;object-fit:contain;border-radius:2px}';
  if (src.includes(rule)) throw new Error('relatives.css already contains the country-flag rule — patch already applied?');
  return src + rule;
}

function patchRelativesSettingsHtml(src) {
  return mustReplace(
    src,
    '\t\t<!-- driver name style -->',
    '\t\t<!-- country flag -->\r\n\t\t<div class="form-group">\r\n\t\t\t<label for="inputRelativesCountryFlag" class="col-sm-3 control-label">Country Flag</label>\r\n\t\t\t<div class="col-sm-9">\r\n\t\t\t\t<label class="checkbox-inline">\r\n\t\t\t\t\t<input ng-model="settings.showCountryFlag" ng-change="saveSettings()" type="checkbox" id="inputRelativesCountryFlag">\r\n\t\t\t\t\tShow driver\'s national flag\r\n\t\t\t\t</label>\r\n\t\t\t</div>\r\n\t\t</div>\r\n\t\t<!-- driver name style -->',
    'settings/relatives.html checkbox'
  );
}

function applyFlags(files) {
  const o = 'apps/server/racing-overlay/', s2 = o + 'standings2/';
  const edit = (p, ...fns) => {
    if (!files[p]) throw new Error('Expected file not found in archive: ' + p);
    let t = files[p].toString('utf8');
    for (const f of fns) t = f(t, p);
    files[p] = Buffer.from(t, 'utf8');
  };
  const cols = patchDefaultColumns, rel = patchRelativesSharedSettings;
  // Standings
  edit(s2 + 'worker/worker.js', patchWorker, rel);
  edit(s2 + 'standings.js', patchStandingsJs, rel);
  edit(s2 + 'index.html', patchIndexHtml);
  edit(s2 + 'standings.css', patchStandingsCss);
  edit(s2 + 'settings/settings.js', patchSettingsJs, cols, rel);
  edit(s2 + 'settings/settings.css', patchSettingsCss);
  // Relatives
  edit(o + 'relatives/relatives.js', patchRelativesJs);
  edit(o + 'relatives/index.html', patchRelativesIndexHtml);
  edit(o + 'relatives/relatives.css', patchRelativesCss);
  edit(o + 'settings/relatives.html', patchRelativesSettingsHtml);
  // Cópias do registro de widgets (só o padrão das opções novas)
  edit(o + 'racing-overlay.js', rel, cols, patchRacingOverlayColumnWidths);
  edit('index.js', patchMainProcessJs, rel);
  edit('app.js', rel, cols);
  for (const p of ['tyres/tyres', 'standings/standings', 'pit-helper/pit-helper', 'pedals/pedals', 'mgu/mgu',
    'inputs-graph/inputs-graph', 'followers/followers', 'counters/counters', 'car-left-right/car-left-right'])
    edit(o + p + '.js', cols, rel);
  edit('apps/server/fuel-calc/fuel-calc.js', rel, cols);
}

function main() {
  const check = process.argv.includes('--check');
  const asar = findAsar(), bak = asar + '.original-backup', tmp = asar + '.new';
  const src = fs.existsSync(bak) ? bak : asar; // sempre a partir do original
  const { header, files } = readAsar(src);
  const orig = Object.assign({}, files);
  applyFlags(files);
  const changed = Object.keys(files).filter((p) => files[p] !== orig[p]);
  for (const p of changed) if (/\.js$/.test(p)) new vm.Script(files[p].toString('utf8'), { filename: p });
  console.log('Origem: ' + src + '\nArquivos alterados (' + changed.length + '):\n  ' + changed.join('\n  '));
  if (check) { console.log('Só conferência: nada foi gravado.'); return; }
  if (src !== bak) fs.copyFileSync(asar, bak, fs.constants.COPYFILE_EXCL);
  try { writeAsar(header, files, tmp); fs.renameSync(tmp, asar); }
  catch (e) { try { fs.unlinkSync(tmp); } catch (_) {} throw e; }
  console.log('Pronto. Backup do original: ' + bak);
}

try { main(); } catch (e) { console.error('FALHOU, Kapps não foi alterado: ' + e.message); process.exitCode = 1; }
