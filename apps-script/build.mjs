// Monta os dois projetos do Google Apps Script em dist/ e, com --push, envia ao Google pelo clasp.
//
//   node build.mjs                    só monta (dist/publico e dist/admin)
//   node build.mjs --push             monta e envia o código aos dois projetos
//   node build.mjs --push --deploy    também atualiza as implantações (a URL continua a mesma)
//   acrescente "publico" ou "admin" para tratar só um dos projetos
//
// O Apps Script não serve arquivos estáticos: cada página do frontend vira um único HTML, com o CSS, o JavaScript
// (módulos juntados pelo esbuild) e as imagens (base64) embutidos.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const AQUI = import.meta.dirname;
const FRONTEND = path.join(AQUI, "..", "frontend");
const SERVIDOR = path.join(AQUI, "servidor");
const DIST = path.join(AQUI, "dist");

// Pastas de servidor/ que entram em cada projeto e a página que ele serve
const PROJETOS = {
    publico: { pastas: ["comum", "repositorios", "servicos", "publico"], pagina: "index.html" },
    admin: { pastas: ["comum", "repositorios", "admin"], pagina: "admin.html" },
};

const argumentos = process.argv.slice(2);
const escolhidos = Object.keys(PROJETOS).filter((p) => argumentos.includes(p));
const projetos = escolhidos.length ? escolhidos : Object.keys(PROJETOS);

function lerConfig() {
    const arquivo = path.join(AQUI, "config.json");
    if (!fs.existsSync(arquivo)) {
        throw new Error("Crie o apps-script/config.json a partir do config.exemplo.json (veja o README).");
    }
    const config = JSON.parse(fs.readFileSync(arquivo, "utf8"));
    if (!config.planilhaId) throw new Error("config.json: informe planilhaId.");
    return config;
}

async function juntarJs(arquivo) {
    const resultado = await build({
        entryPoints: [path.join(FRONTEND, arquivo)],
        bundle: true,
        format: "esm",
        target: "es2022",
        charset: "utf8",
        write: false,
        legalComments: "none",
    });
    // "</script" dentro do código fecharia a tag antes da hora
    return resultado.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
}

async function montarPagina(pagina) {
    let html = fs.readFileSync(path.join(FRONTEND, pagina), "utf8");
    html = html.replace(/<link rel="stylesheet" href="\/css\/([\w-]+\.css)">/g, (_, css) =>
        `<style>\n${fs.readFileSync(path.join(FRONTEND, "css", css), "utf8")}</style>`);
    for (const [tag, js] of [...html.matchAll(/<script type="module" src="\/(js\/[\w/.-]+)"><\/script>/g)]) {
        const codigo = await juntarJs(js);
        html = html.replace(tag, () => `<script type="module">\n${codigo}</script>`);
    }
    html = html.replace(/\/img\/([\w.-]+\.png)/g, (_, imagem) =>
        `data:image/png;base64,${fs.readFileSync(path.join(FRONTEND, "img", imagem)).toString("base64")}`);
    const local = html.match(/(?:href|src|srcset)="\/(?!\/)[^"]*"/);
    if (local) throw new Error(`${pagina}: referência a arquivo local que não foi embutida: ${local[0]}`);
    return html;
}

function copiarServidor(pastas, destino) {
    for (const pasta of pastas) {
        fs.cpSync(path.join(SERVIDOR, pasta), path.join(destino, pasta), { recursive: true });
    }
}

async function montar(projeto, config) {
    const { pastas, pagina } = PROJETOS[projeto];
    const destino = path.join(DIST, projeto);
    fs.rmSync(destino, { recursive: true, force: true });
    fs.mkdirSync(destino, { recursive: true });

    copiarServidor(pastas, destino);
    fs.writeFileSync(
        path.join(destino, "Config.js"),
        `// Gerado pelo build.mjs a partir do config.json\nconst CONFIG = { PLANILHA_ID: ${JSON.stringify(config.planilhaId)} };\n`,
    );
    fs.copyFileSync(path.join(AQUI, "manifestos", `${projeto}.json`), path.join(destino, "appsscript.json"));
    fs.writeFileSync(path.join(destino, path.basename(pagina)), await montarPagina(pagina));

    const scriptId = config.projetos?.[projeto]?.scriptId;
    if (scriptId) fs.writeFileSync(path.join(destino, ".clasp.json"), JSON.stringify({ scriptId, rootDir: "." }, null, 2));
    console.log(`dist/${projeto} montado.`);
    return { destino, scriptId, implantacao: config.projetos?.[projeto]?.deploymentId };
}

function enviar(projeto, { destino, scriptId, implantacao }) {
    if (!scriptId) throw new Error(`config.json: informe projetos.${projeto}.scriptId para enviar.`);
    execSync("npx clasp push --force", { cwd: destino, stdio: "inherit" });
    if (argumentos.includes("--deploy")) {
        if (!implantacao) throw new Error(`config.json: informe projetos.${projeto}.deploymentId para atualizar a implantação.`);
        const descricao = `build ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
        execSync(`npx clasp deploy --deploymentId ${implantacao} --description "${descricao}"`, { cwd: destino, stdio: "inherit" });
    }
}

const config = lerConfig();
for (const projeto of projetos) {
    const montado = await montar(projeto, config);
    if (argumentos.includes("--push")) enviar(projeto, montado);
}
