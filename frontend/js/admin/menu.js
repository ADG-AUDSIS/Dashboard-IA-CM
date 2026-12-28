// Menu lateral: mostra a seção indicada no endereço (#anos, #usuarios...).
// Mesma ordem do menu (cadastros em ordem alfabética); a primeira que o perfil pode usar abre ao entrar
const SECOES = ["avaliar", "anos", "instrumentos", "papeis", "usuarios"];
const menuLateral = bootstrap.Offcanvas.getOrCreateInstance(document.getElementById("menu-lateral"));
let secoesPermitidas = SECOES;

function navegar() {
    const pedida = location.hash.slice(1);
    const atual = secoesPermitidas.includes(pedida) ? pedida : secoesPermitidas[0];
    for (const secao of SECOES) {
        document.getElementById(`secao-${secao}`).classList.toggle("d-none", secao !== atual);
    }
    for (const link of document.querySelectorAll(".menu-lateral .nav-link")) {
        const ativo = link.dataset.secao === atual;
        link.classList.toggle("active", ativo);
        if (ativo) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    }
    menuLateral.hide();
}

window.addEventListener("hashchange", navegar);

// pode(secao) diz se o perfil tem acesso à seção; as demais somem do menu.
// Chamada de novo a cada troca de perfil.
export function iniciarMenu(pode) {
    secoesPermitidas = SECOES.filter(pode);
    for (const link of document.querySelectorAll(".menu-lateral .nav-link")) {
        link.classList.toggle("d-none", !secoesPermitidas.includes(link.dataset.secao));
    }
    for (const grupo of document.querySelectorAll(".menu-lateral .menu-grupo")) {
        grupo.classList.toggle("d-none", !grupo.querySelector(".nav-link:not(.d-none)"));
    }
    document.getElementById("sem-secoes").classList.toggle("d-none", secoesPermitidas.length > 0);
    navegar();
}
