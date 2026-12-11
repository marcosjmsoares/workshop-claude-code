"""Valida que corrigir_vendas.py resolveu todos os itens do diagnóstico.

Executa o script sobre data/planilha_vendas.csv em uma pasta temporária
e confere o CSV gerado (relido do disco) e o relatório de correções.

Uso (só biblioteca padrão, sem instalar nada):
  python -m unittest -v test_corrigir_vendas
Também funciona com pytest, se instalado.
"""

import contextlib
import io
import re
import tempfile
import unittest
from pathlib import Path

import pandas as pd

import corrigir_vendas as cv
import validar_vendas as vv

REGIOES = {"Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"}
STATUS = {"Fechado Ganho", "Fechado Perdido"}
COLUNAS_ORIGINAIS = ["ID Pedido", "Nome do Cliente", "Região", "Representante",
                     "Data do Pedido", "Receita", "Produto", "Status", "Observações"]


class TestCorrecaoVendas(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        pasta = Path(cls.tmp.name)
        cls.saida = pasta / "corrigida.csv"
        relatorio = pasta / "relatorio.csv"
        with contextlib.redirect_stdout(io.StringIO()):
            cv.main(cv.ENTRADA, cls.saida, relatorio)

        cls.bytes_saida = cls.saida.read_bytes()
        cls.df = pd.read_csv(cls.saida, dtype=str, keep_default_na=False,
                             encoding="utf-8-sig")
        cls.rel = pd.read_csv(relatorio, dtype=str, keep_default_na=False,
                              encoding="utf-8-sig")
        cls.orig = pd.read_csv(cv.ENTRADA, dtype=str, keep_default_na=False)
        cls.por_id = cls.df.set_index("ID Pedido")

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def linha(self, pedido):
        return self.por_id.loc[str(pedido)]

    # ---------- Estrutura geral ----------
    def test_colunas_esperadas(self):
        self.assertEqual(list(self.df.columns), COLUNAS_ORIGINAIS + ["Pendências"])

    def test_nenhum_pedido_perdido_alem_das_duplicatas_exatas(self):
        removidos = set(self.orig["ID Pedido"]) - set(self.df["ID Pedido"])
        self.assertEqual(removidos, {"1005"})

    def test_ids_unicos(self):
        self.assertFalse(self.df["ID Pedido"].duplicated().any())

    def test_sem_espacos_sobrando(self):
        for col in self.df.columns:
            valores = self.df[col]
            self.assertTrue((valores == valores.str.strip()).all(), col)
            self.assertFalse(valores.str.contains(r"\s{2,}").any(), col)

    # ---------- Item 1: duplicatas ----------
    def test_1_sem_duplicatas_exatas(self):
        chave = self.df["Nome do Cliente"].str.lower() + "|" + self.df["Data do Pedido"] \
            + "|" + self.df["Receita"] + "|" + self.df["Produto"]
        self.assertFalse(chave.duplicated().any())

    def test_1_duplicata_exata_registrada_no_relatorio(self):
        r = self.rel[self.rel["ID Pedido"] == "1005"]
        self.assertTrue(r["Motivo"].str.contains("Duplicata exata do pedido 1001").any())

    def test_1_possiveis_duplicatas_sinalizadas(self):
        esperado = {"1014": "1008", "1017": "1004", "1025": "1007", "1029": "1006"}
        for pedido, original in esperado.items():
            self.assertIn(f"Possível duplicata do pedido {original}",
                          self.linha(pedido)["Pendências"], pedido)

    # ---------- Item 2: campos vazios ----------
    def test_2_regiao_e_representante_preenchidos(self):
        self.assertTrue((self.df["Região"] != "").all())
        self.assertTrue((self.df["Representante"] != "").all())
        self.assertTrue((self.df["Status"] != "").all())

    def test_2_inferencias_corretas(self):
        self.assertEqual(self.linha(1006)["Região"], "Centro-Oeste")
        self.assertEqual(self.linha(1016)["Região"], "Sul")
        self.assertEqual(self.linha(1027)["Representante"], "Sara Jorge")

    def test_2_receita_ausente_sinalizada(self):
        sem_receita = self.df[self.df["Receita"] == ""]
        self.assertEqual(set(sem_receita["ID Pedido"]), {"1009", "1021"})
        self.assertTrue(sem_receita["Pendências"].str.contains("Receita ausente").all())

    def test_2_pendencias_somente_onde_necessario(self):
        com_pendencia = set(self.df.loc[self.df["Pendências"] != "", "ID Pedido"])
        self.assertEqual(com_pendencia, {"1009", "1021", "1014", "1017", "1025", "1029"})

    # ---------- Item 3: dado na coluna errada ----------
    def test_3_status_movido_de_observacoes(self):
        l = self.linha(1007)
        self.assertEqual(l["Status"], "Fechado Perdido")
        self.assertEqual(l["Observações"], "")

    def test_3_observacoes_sem_status(self):
        obs = self.df["Observações"].str.lower()
        self.assertFalse(obs.str.contains("fechado|closed").any())

    # ---------- Item 4: datas ----------
    def test_4_datas_formato_iso_validas(self):
        self.assertTrue(self.df["Data do Pedido"].str.fullmatch(r"\d{4}-\d{2}-\d{2}").all())
        pd.to_datetime(self.df["Data do Pedido"], format="%Y-%m-%d")  # falha se inválida

    def test_4_conversao_de_cada_formato(self):
        self.assertEqual(self.linha(1001)["Data do Pedido"], "2024-01-15")  # DD/MM/AAAA
        self.assertEqual(self.linha(1002)["Data do Pedido"], "2024-01-22")  # ISO
        self.assertEqual(self.linha(1003)["Data do Pedido"], "2024-01-05")  # "5 jan. 2024"
        self.assertEqual(self.linha(1008)["Data do Pedido"], "2024-03-03")  # "3 março 2024"
        self.assertEqual(self.linha(1017)["Data do Pedido"], "2024-05-02")  # "2 maio 2024"

    def test_4_funcao_converter_data(self):
        self.assertEqual(str(cv.converter_data("10 jun. 2024")), "2024-06-10")
        self.assertEqual(str(cv.converter_data("1 Abril 2024")), "2024-04-01")
        self.assertIsNone(cv.converter_data("data inválida"))

    # ---------- Item 5: maiúsculas e minúsculas ----------
    def test_5_nomes_capitalizados(self):
        for col in ["Nome do Cliente", "Representante"]:
            for nome in self.df[col]:
                self.assertEqual(nome, cv.nome_proprio(nome), f"{col}: {nome}")
                self.assertFalse(nome.isupper() or nome.islower(), f"{col}: {nome}")

    def test_5_regioes_validas(self):
        self.assertTrue(set(self.df["Região"]) <= REGIOES)

    def test_5_representantes_unicos(self):
        self.assertEqual(set(self.df["Representante"]),
                         {"Sara Jorge", "Bruno Carvalho", "Tomás Bastos", "Raquel Verde"})

    def test_5_acentos_preservados(self):
        self.assertEqual(self.linha(1012)["Nome do Cliente"], "Dérico Mendes")
        self.assertEqual(self.linha(1017)["Representante"], "Tomás Bastos")

    # ---------- Item 6: status ----------
    def test_6_status_padronizado(self):
        self.assertTrue(set(self.df["Status"]) <= STATUS)
        self.assertEqual(self.linha(1019)["Status"], "Fechado Ganho")  # era "closed won"

    # ---------- Item 7: receita ----------
    def test_7_receita_numerica(self):
        preenchidas = self.df.loc[self.df["Receita"] != "", "Receita"]
        self.assertTrue(preenchidas.str.fullmatch(r"\d+\.\d{2}").all())
        self.assertFalse(self.df["Receita"].str.contains("R\\$").any())

    def test_7_valores_preservados(self):
        orig = self.orig.set_index("ID Pedido")["Receita"]
        for pedido, valor in self.por_id["Receita"].items():
            esperado = orig[pedido].replace("R$", "").strip()
            self.assertEqual(valor, esperado, pedido)

    def test_7_funcao_converter_receita_padrao_brasileiro(self):
        self.assertEqual(cv.converter_receita("R$ 4.320,50"), 4320.5)
        self.assertIsNone(cv.converter_receita(""))

    def test_7_total_fechado_ganho(self):
        ganho = self.df[self.df["Status"] == "Fechado Ganho"]
        total = pd.to_numeric(ganho["Receita"], errors="coerce").sum()
        self.assertAlmostEqual(total, 113720.00, places=2)

    # ---------- Item 8: ordem cronológica ----------
    def test_8_ordenado_por_data(self):
        datas = self.df["Data do Pedido"].tolist()
        self.assertEqual(datas, sorted(datas))
        self.assertEqual(self.df.iloc[0]["ID Pedido"], "1003")

    # ---------- Item 9: formato do arquivo ----------
    def test_9_quebra_de_linha_final_e_bom(self):
        self.assertTrue(self.bytes_saida.endswith(b"\n"))
        self.assertTrue(self.bytes_saida.startswith(b"\xef\xbb\xbf"))
        self.assertNotIn(b"\r\n", self.bytes_saida)

    # ---------- Relatório e limpeza de observações ----------
    def test_observacoes_redundantes_removidas(self):
        obs = set(self.df["Observações"]) - {""}
        self.assertEqual(obs, {"cliente recorrente"})

    def test_relatorio_tem_colunas_e_registros(self):
        self.assertEqual(list(self.rel.columns),
                         ["ID Pedido", "Coluna", "Antes", "Depois", "Motivo"])
        self.assertGreater(len(self.rel), 0)

    def test_validador_generico_aprova_saida(self):
        reprovados = [r for r in vv.validar(self.bytes_saida) if not r[2]]
        self.assertEqual(reprovados, [])

    def test_validador_generico_reprova_original(self):
        reprovados = [r for r in vv.validar(cv.ENTRADA.read_bytes()) if not r[2]]
        self.assertTrue(reprovados)

    def test_execucao_repetida_nao_duplica_relatorio(self):
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()):
            _, rel1 = cv.main(cv.ENTRADA, Path(d) / "a.csv", Path(d) / "r1.csv")
            _, rel2 = cv.main(cv.ENTRADA, Path(d) / "b.csv", Path(d) / "r2.csv")
        self.assertEqual(len(rel1), len(rel2))


if __name__ == "__main__":
    unittest.main(verbosity=2)
