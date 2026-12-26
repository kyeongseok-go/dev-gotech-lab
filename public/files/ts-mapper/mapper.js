const VERBATIM = 0;

function transform({ content }) {
  const mappings = [];
  let text = "declare const messages: {\n";
  let isOpen = false;
  let offset = 0;
  // 원본에서 그대로 옮긴 글자만 위치 짝을 남긴다
  const copy = (piece, at) => {
    mappings.push([text.length, piece.length, at, piece.length, VERBATIM]);
    text += piece;
  };
  for (const line of content.split("\n")) {
    const section = /^\[(\w+)\]/.exec(line);
    const entry = /^(\w+)( = )(".*")/.exec(line);
    if (section) {
      text += isOpen ? "};\n" : "";
      copy(section[1], offset + 1);
      text += ": {\n";
      isOpen = true;
    } else if (entry) {
      copy(entry[1], offset);
      text += ": ";
      copy(entry[3], offset + entry[1].length + entry[2].length);
      text += ";\n";
    }
    offset += line.length + 1;
  }
  text += `${isOpen ? "};\n" : ""}};\nexport default messages;\n`;
  return { text, extension: ".ts", mappings };
}

const answers = {
  initialize: () => ({ positionEncoding: "utf-16", diagnosticSource: "toml" }),
  openProject: () => ({}),
  transform,
  closeProject: () => null,
};

// tsc와 표준 입출력으로 묻고 답한다
let buffer = Buffer.alloc(0);
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const head = buffer.indexOf("\r\n\r\n");
    if (head < 0) return;
    const end = head + 4 + Number(/Content-Length: (\d+)/i.exec(buffer.toString("ascii", 0, head))[1]);
    if (buffer.length < end) return;
    const { id, method, params } = JSON.parse(buffer.toString("utf8", head + 4, end));
    buffer = buffer.subarray(end);
    const body = JSON.stringify({ jsonrpc: "2.0", id, result: answers[method](params) });
    process.stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  }
});
