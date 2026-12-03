"""Leitura do mapa de campos e validação dos dados informados pelo engenheiro."""

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

TIPOS_VALIDOS = {"texto", "texto_longo", "numero", "data", "selecao", "caixa_marcacao"}


class MapaInvalido(Exception):
    pass


@dataclass
class Campo:
    id: str
    rotulo: str
    seletor: str
    tipo: str = "texto"
    obrigatorio: bool = False
    tamanho_max: int | None = None
    padrao: str | None = None
    opcoes: list[str] = field(default_factory=list)
    dica: str | None = None

    def publico(self) -> dict:
        """O que a interface precisa saber (sem seletores internos)."""
        return {
            "id": self.id, "rotulo": self.rotulo, "tipo": self.tipo,
            "obrigatorio": self.obrigatorio, "tamanho_max": self.tamanho_max,
            "padrao": self.padrao, "opcoes": self.opcoes, "dica": self.dica,
        }


@dataclass
class Mapa:
    pagina: str
    url_contem: str
    campos: list[Campo]


def carregar_mapa(caminho: Path) -> Mapa:
    try:
        bruto = json.loads(Path(caminho).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise MapaInvalido(f"Não foi possível ler o mapa de campos: {exc}") from exc

    campos = []
    ids = set()
    for i, c in enumerate(bruto.get("campos", []), start=1):
        try:
            campo = Campo(**{k: v for k, v in c.items() if not k.startswith("_")})
        except TypeError as exc:
            raise MapaInvalido(f"Campo #{i} inválido: {exc}") from exc
        if campo.tipo not in TIPOS_VALIDOS:
            raise MapaInvalido(f"Campo '{campo.id}': tipo '{campo.tipo}' não suportado")
        if campo.id in ids:
            raise MapaInvalido(f"Campo '{campo.id}' repetido")
        if campo.tipo == "selecao" and not campo.opcoes:
            raise MapaInvalido(f"Campo '{campo.id}': seleção sem opções")
        # Barreira de segurança: o mapa não pode apontar para botões de envio.
        if re.search(r"submit|button|salvar|enviar|confirmar|finalizar", campo.seletor, re.IGNORECASE):
            raise MapaInvalido(f"Campo '{campo.id}': seletor parece ser um botão de envio; não permitido no MVP")
        ids.add(campo.id)
        campos.append(campo)

    if not campos:
        raise MapaInvalido("O mapa não possui campos")
    return Mapa(pagina=bruto.get("pagina", ""), url_contem=bruto.get("url_contem", ""), campos=campos)


def validar_dados(mapa: Mapa, dados: dict) -> tuple[dict, dict]:
    """Retorna (dados_limpos, erros_por_campo)."""
    limpos, erros = {}, {}
    for campo in mapa.campos:
        bruto = dados.get(campo.id)
        if campo.tipo == "caixa_marcacao":
            limpos[campo.id] = bool(bruto)
            continue

        valor = "" if bruto is None else str(bruto).strip()
        if not valor:
            if campo.obrigatorio:
                erros[campo.id] = "Campo obrigatório"
            continue

        if campo.tamanho_max and len(valor) > campo.tamanho_max:
            erros[campo.id] = f"Máximo de {campo.tamanho_max} caracteres"
        elif campo.tipo == "numero":
            normalizado = valor.replace(".", "").replace(",", ".") if "," in valor else valor
            try:
                float(normalizado)
                valor = normalizado
            except ValueError:
                erros[campo.id] = "Informe um número (ex.: 120,50)"
        elif campo.tipo == "data" and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", valor):
            erros[campo.id] = "Data inválida (AAAA-MM-DD)"
        elif campo.tipo == "selecao" and valor not in campo.opcoes:
            erros[campo.id] = "Opção inválida"
        elif campo.padrao and not re.fullmatch(campo.padrao, valor):
            erros[campo.id] = campo.dica or "Formato inválido"

        if campo.id not in erros:
            limpos[campo.id] = valor

    extras = set(dados) - {c.id for c in mapa.campos}
    if extras:
        erros["_extras"] = "Campos desconhecidos: " + ", ".join(sorted(extras))
    return limpos, erros
