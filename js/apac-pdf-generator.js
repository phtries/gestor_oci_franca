(function (global) {
  const TEMPLATE_PATH = 'data/template_apac.png';

  const RACA_COR_MAP = {
    '01': 'BRANCA',
    '02': 'PRETA',
    '03': 'PARDA',
    '04': 'AMARELA',
    '05': 'INDIGENA',
    '99': 'SEM INFORMACAO'
  };

  // Fallback de segurança para os principais procedimentos
  const PROCEDIMENTOS_FALLBACK = {
    "0905010035": "OCI AVALIACAO INICIAL EM OFTALMOLOGIA - A PARTIR DE 9 ANOS",
    "0905010019": "OCI AVALIACAO INICIAL EM OFTALMOLOGIA - 0 A 8 ANOS",
    "0211060020": "BIOMICROSCOPIA DE FUNDO DE OLHO",
    "0211060127": "MAPEAMENTO DE RETINA",
    "0211060232": "TESTE ORTOPTICO",
    "0211060259": "TONOMETRIA",
    "0301010072": "CONSULTA MEDICA EM ATENCAO ESPECIALIZADA",
    "0301010102": "CONSULTA PARA DIAGNOSTICO/REAVALIACAO DE GLAUCOMA",
    "0902010018": "OCI AVALIACAO DE RISCO CIRURGICO",
    "0903010020": "OCI AVALIACAO DIAGNOSTICA EM ORTOPEDIA COM RECURSOS DE RADIOLOGIA E ULTRASSONOGRAFIA",
    "0205020062": "ULTRASSONOGRAFIA DE ARTICULACAO",
    "0211020036": "ELETROCARDIOGRAMA",
    "0214020010": "ELETROCARDIOGRAMA",
    "0201010010": "EXAME ESPECIAL DE RASTREAMENTO DE DOENCAS CARDIOVASCULARES"
  };

  // DICIONÁRIO FIXO DE CIDs (Opção 1)
  const CIDS_FALLBACK = {
    // Cardiologia & Risco
    "Z136": "Exame especial de rastreamento de doenças cardiovasculares",
    "Z848": "História familiar de outras afecções especificadas",
    "Z018": "Outros exames especiais especificados",
    "Z488": "Outro seguimento cirúrgico especificado",
    "Z489": "Seguimento cirúrgico não especificado",
    "I10": "Hipertensão essencial (primária)",
    "I11": "Doença cardíaca hipertensiva",
    
    // Ortopedia (M15 a M19, M250, M91 a M95, Q65, Q66)
    "M15": "Poliartrose",
    "M150": "(Osteo)artrose primária generalizada",
    "M153": "Artrose múltipla secundária",
    "M154": "(Osteo)artrose erosiva",
    "M158": "Outras poliartroses",
    "M159": "Poliartrose não especificada",
    "M16": "Coxartrose [artrose do quadril]",
    "M160": "Coxartrose primária bilateral",
    "M161": "Outras coxartroses primárias",
    "M162": "Coxartrose bilateral resultante de displasia",
    "M163": "Outras coxartroses displásicas",
    "M164": "Coxartrose bilateral pós-traumática",
    "M165": "Outras coxartroses pós-traumáticas",
    "M166": "Outras coxartroses secundárias bilaterais",
    "M167": "Outras coxartroses secundárias",
    "M169": "Coxartrose não especificada",
    "M17": "Gonartrose [artrose do joelho]",
    "M170": "Gonartrose primária bilateral",
    "M171": "Outras gonartroses primárias",
    "M172": "Gonartrose pós-traumática bilateral",
    "M173": "Outras gonartroses pós-traumática",
    "M174": "Outras gonartroses secundárias bilaterais",
    "M175": "Outras gonartroses secundárias",
    "M179": "Gonartrose não especificada",
    "M18": "Artrose da primeira articulação carpometacarpiana",
    "M19": "Outras artroses",
    "M190": "Artrose primária de outras articulações",
    "M191": "Artrose pós-traumática de outras articulações",
    "M192": "Outras artroses secundárias",
    "M198": "Outras artroses especificadas",
    "M199": "Artrose não especificada",
    "M250": "Hemartrose",
    "M91": "Osteocondrose juvenil do quadril e da pelve",
    "M92": "Outras osteocondroses juvenis",
    "M93": "Outras osteocondropatias",
    "M94": "Outros transtornos das cartilagens",
    "M95": "Outras deformidades adquiridas do sistema osteomuscular",
    "Q65": "Malformações congênitas do quadril",
    "Q66": "Deformidades congênitas do pé"
  };

  function somenteDigitos(val) {
    return String(val || '').replace(/\D/g, '');
  }

  function formatarData(val) {
    const d = somenteDigitos(val);
    if (d.length !== 8) return val || '';
    return `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
  }

  function formatarProcedimento(codigo) {
    const d = somenteDigitos(codigo);
    if (d.length === 10) return `${d.slice(0, 9)}-${d.slice(9)}`;
    return codigo || '';
  }

  // --- MÁSCARAS DE FORMATAÇÃO ---
  function formatarDocPaciente(doc) {
    const d = somenteDigitos(doc);
    if (d.length === 11) {
      return `CPF: ${d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}`;
    } else if (d.length === 15) {
      return `CNS: ${d.replace(/(\d{3})(\d{4})(\d{4})(\d{4})/, '$1 $2 $3 $4')}`;
    }
    return doc;
  }

  function formatarApacComPontos(num) {
    const d = somenteDigitos(num);
    if (d.length === 13) {
      return d.replace(/(\d{3})(\d{3})(\d{3})(\d{3})(\d{1})/, '$1.$2.$3.$4-$5');
    }
    return num;
  }
  // ------------------------------------

  function limitarTexto(texto, limite) {
    if (!texto) return '';
    const str = String(texto).trim();
    if (str.length <= limite) return str;
    return str.substring(0, limite) + '...';
  }

  function buscarNomeProcedimento(cod) {
    if (!cod) return '';
    const limpo = somenteDigitos(cod);
    
    try {
       const raw = localStorage.getItem('gestor_oci_state_v1');
       if (raw) {
          const local = JSON.parse(raw);
          
          if (Array.isArray(local.procedimentos_oci)) {
             const procOci = local.procedimentos_oci.find(p => p && (somenteDigitos(p.cod_principal) === limpo || somenteDigitos(p.codigo) === limpo));
             if (procOci && (procOci.nome_oci || procOci.descricao || procOci.nome)) return procOci.nome_oci || procOci.descricao || procOci.nome;

             for (const oci of local.procedimentos_oci) {
               const sec = (oci.procedimentos_secundarios || []).find(s => s && somenteDigitos(s.cod_procedimento || s.cod) === limpo);
               if (sec && (sec.nome_procedimento || sec.nome)) return sec.nome_procedimento || sec.nome;
             }
          }

          if (Array.isArray(local.exames_ortopedia)) {
             const rx = local.exames_ortopedia.find(e => e && somenteDigitos(e.cod || e.codigo) === limpo);
             if (rx && (rx.nome || rx.descricao)) return rx.nome || rx.descricao;
          }
       }
    } catch(e) {}

    try {
       const rxRows = document.querySelectorAll('#table-exames tr');
       for(let row of rxRows) {
           const cells = row.querySelectorAll('td');
           if(cells.length >= 2) {
               const rowCod = somenteDigitos(cells[0].textContent);
               if(rowCod === limpo) return cells[1].textContent.trim();
           }
       }
    } catch(e) {}

    return PROCEDIMENTOS_FALLBACK[limpo] || '';
  }

  const TIPOS_OCI_LABELS = {
    RISCO_CIRURGICO: 'RISCO CIRURGICO',
    CARDIOLOGIA: 'CARDIOLOGIA',
    ORTOPEDIA: 'ORTOPEDIA',
    ORTOPEDIA_USG: 'ORTOPEDIA (USG)'
  };

  const TIPOS_OCI_FALLBACK = {
    '0902010018': 'RISCO CIRURGICO',
    '0902010026': 'CARDIOLOGIA',
    '0903010011': 'ORTOPEDIA',
    '0903010020': 'ORTOPEDIA (USG)',
    '0905010035': 'OFTALMOLOGIA',
    '0905010019': 'OFTALMOLOGIA'
  };

  function buscarTipoOci(cod) {
    const limpo = somenteDigitos(cod);
    if (!limpo) return buscarNomeProcedimento(cod);

    try {
      const raw = localStorage.getItem('gestor_oci_state_v1');
      if (raw) {
        const local = JSON.parse(raw);
        if (Array.isArray(local.procedimentos_oci)) {
          const procOci = local.procedimentos_oci.find(p => p && (
            somenteDigitos(p.cod_principal) === limpo ||
            somenteDigitos(p.codigo_oci) === limpo
          ));
          if (procOci) {
            const tipo = String(procOci.tipo_oci || procOci.especialidade || '').trim();
            if (tipo) return TIPOS_OCI_LABELS[tipo] || tipo.replace(/_/g, ' ');
          }
        }
      }
    } catch (e) {}

    return TIPOS_OCI_FALLBACK[limpo] || buscarNomeProcedimento(cod);
  }

  function buscarNomeEstabelecimento(cnes) {
    if (!cnes) return '';
    const limpo = somenteDigitos(cnes);
    
    try {
       const raw = localStorage.getItem('gestor_oci_state_v1');
       if (raw) {
          const local = JSON.parse(raw);
          if (Array.isArray(local.estabelecimentos)) {
             const estab = local.estabelecimentos.find(e => {
                if(!e) return false;
                const eCnes = somenteDigitos(e.cnes || e.cod_solicitante || '');
                return eCnes === limpo || 
                       (eCnes.length >= 6 && limpo.startsWith(eCnes.substring(0,6))) || 
                       (limpo.length >= 6 && eCnes.startsWith(limpo.substring(0,6)));
             });
             if (estab && (estab.nome_fantasia || estab.desc_solicitante || estab.nome)) {
                return estab.nome_fantasia || estab.desc_solicitante || estab.nome;
             }
          }
       }
    } catch(e) {}

    try {
       const rows = document.querySelectorAll('#table-estabelecimentos tr');
       for(let row of rows) {
           const cells = row.querySelectorAll('td');
           if(cells.length >= 2) {
               const rowNome = cells[0].textContent.trim();
               const rowCnes = somenteDigitos(cells[1].textContent);
               if(rowCnes === limpo || (rowCnes.length >= 6 && limpo.startsWith(rowCnes.substring(0,6)))) {
                   return rowNome;
               }
           }
       }
    } catch(e) {}

    return '';
  }

  function buscarNomeMedico(cns) {
    if (!cns) return '';
    const limpo = somenteDigitos(cns);
    
    try {
       const raw = localStorage.getItem('gestor_oci_state_v1');
       if (raw) {
          const local = JSON.parse(raw);
          if (Array.isArray(local.medicos)) {
             const med = local.medicos.find(m => m && somenteDigitos(m.cartao_sus) === limpo);
             if (med && med.nome_completo) return med.nome_completo;
          }
       }
    } catch(e) {}

    try {
       const rows = document.querySelectorAll('#table-medicos tr');
       for(let row of rows) {
           const cells = row.querySelectorAll('td');
           if(cells.length >= 2) {
               const rowNome = cells[0].textContent.trim();
               const rowCns = somenteDigitos(cells[1].textContent);
               if(rowCns === limpo) return rowNome;
           }
       }
    } catch(e) {}

    return '';
  }

  function buscarDadosMedicoCompleto(cns) {
    if (!cns) return null;
    const limpo = somenteDigitos(cns);
    try {
       const raw = localStorage.getItem('gestor_oci_state_v1');
       if (raw) {
          const local = JSON.parse(raw);
          if (Array.isArray(local.medicos)) {
             return local.medicos.find(m => m && somenteDigitos(m.cartao_sus) === limpo) || null;
          }
       }
    } catch(e) {}
    return null;
  }

  function buscarCid(cod) {
    if (!cod) return '';
    const cidStr = String(cod).trim().toUpperCase();
    
    try {
       const raw = localStorage.getItem('gestor_oci_state_v1');
       if (raw) {
          const local = JSON.parse(raw);
          if (Array.isArray(local.exames_ortopedia)) {
             const cid = local.exames_ortopedia.find(c => c && String(c.cod || c.codigo).trim().toUpperCase() === cidStr);
             if (cid && (cid.nome || cid.descricao)) return cid.nome || cid.descricao;
          }
       }
    } catch(e) {}
    
    // Se não achou na memória do Gestor OCI, busca no nosso dicionário fixo
    return CIDS_FALLBACK[cidStr] || '';
  }

  function strip(linha, ini, fim) {
    return linha.substring(ini - 1, fim).trim();
  }

  function parseRemessaTxt(conteudo) {
    compFormatada = '';
    const linhas = conteudo.split(/\r?\n/).filter(l => l.trim().length > 0);
    const header = {};
    const apacs = {};

    linhas.forEach(linha => {
      const tipo = linha.slice(0, 2);
      if (tipo === '01') {
        const compRaw = strip(linha, 8, 13);
        header.competencia = compRaw;
        if (compRaw.length === 6) {
           compFormatada = `${compRaw.substring(4,6)}/${compRaw.substring(0,4)}`;
        }
        header.orgao_origem = strip(linha, 24, 53);
      } else if (tipo === '14') {
        const numApac = strip(linha, 9, 21);
        apacs[numApac] = {
          tipo_registro: tipo,
          competencia: strip(linha, 3, 8),
          numero_apac: numApac,
          uf_codigo: strip(linha, 22, 23),
          cnes_executante: strip(linha, 24, 30),
          data_processamento: strip(linha, 31, 38),
          data_inicio_validade: strip(linha, 39, 46),
          data_fim_validade: strip(linha, 47, 54),
          tipo_atendimento: strip(linha, 55, 56),
          tipo_apac: strip(linha, 57, 57),
          nome_paciente: strip(linha, 58, 87),
          nome_mae: strip(linha, 88, 117),
          logradouro: strip(linha, 118, 147),
          numero_endereco: strip(linha, 148, 152),
          complemento: strip(linha, 153, 162),
          cep: strip(linha, 163, 170),
          municipio_codigo: strip(linha, 171, 177),
          data_nascimento: strip(linha, 178, 185),
          sexo: strip(linha, 186, 186).toUpperCase(),
          medico_responsavel: strip(linha, 187, 216),
          procedimento_principal: strip(linha, 217, 226),
          nome_autorizador: strip(linha, 237, 266),
          cns_paciente: strip(linha, 267, 281),
          cns_responsavel: strip(linha, 282, 296),
          cns_autorizador: strip(linha, 297, 311),
          cid_causas_associadas: strip(linha, 312, 315),
          numero_prontuario: strip(linha, 316, 325),
          cnes_solicitante: strip(linha, 326, 332),
          data_solicitacao: strip(linha, 333, 340),
          data_autorizacao: strip(linha, 341, 348),
          codigo_emissor: strip(linha, 349, 358),
          carater_atendimento: strip(linha, 359, 360),
          apac_anterior: strip(linha, 361, 373),
          raca_cor: strip(linha, 374, 375),
          nome_responsavel_paciente: strip(linha, 376, 405),
          nacionalidade: strip(linha, 406, 408),
          etnia: strip(linha, 409, 412),
          codigo_logradouro: strip(linha, 413, 415),
          bairro: strip(linha, 416, 445),
          ddd_telefone: strip(linha, 446, 447),
          telefone: strip(linha, 448, 456),
          email: strip(linha, 457, 496),
          cns_executante: strip(linha, 497, 511),
          cpf_paciente: somenteDigitos(linha.substring(511)),
          procedimentos: []
        };
      } else if (tipo === '06') {
        const numApac = strip(linha, 9, 21);
        if (apacs[numApac]) {
          apacs[numApac].cid_principal = strip(linha, 22, 25);
        }
      } else if (tipo === '13') {
        const numApac = strip(linha, 9, 21);
        if (apacs[numApac]) {
          apacs[numApac].procedimentos.push({
            codigo_procedimento: strip(linha, 22, 31),
            quantidade: strip(linha, 38, 44),
            cid_principal: strip(linha, 65, 68)
          });
        }
      }
    });

    const lista = Object.values(apacs);
    lista.forEach(a => {
      if (!a.cid_principal) {
        const procCid = a.procedimentos.find(p => p.cid_principal);
        a.cid_principal = procCid ? procCid.cid_principal : '';
      }
    });

    return { header, apacs: lista };
  }

  const MM_TO_PT = 72 / 25.4;
  const PAGE_HEIGHT_PT = 297 * MM_TO_PT;

  function desenharTexto(page, font, text, xMm, yMm, sizePt = 9, hMm = 5) {
    if (!text) return;
    const xPt = xMm * MM_TO_PT;
    const baselineOffsetMm = (hMm === 5) ? 3.8 : (hMm * 0.76); 
    const yPt = PAGE_HEIGHT_PT - ((yMm + baselineOffsetMm) * MM_TO_PT);

    page.drawText(String(text), {
      x: xPt,
      y: yPt,
      size: sizePt,
      font: font,
      color: PDFLib.rgb(0, 0, 0)
    });
  }

  async function gerarPdfApacs(apacs, templateBytes) {
    const pdfDoc = await PDFLib.PDFDocument.create();
    const templateImage = await pdfDoc.embedPng(templateBytes);
    const font = await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(PDFLib.StandardFonts.HelveticaBold);

    for (const apac of apacs) {
      const page = pdfDoc.addPage([210 * MM_TO_PT, 297 * MM_TO_PT]);
      page.drawImage(templateImage, { x: 0, y: 0, width: 210 * MM_TO_PT, height: 297 * MM_TO_PT });

      const nomeEstabSol = buscarNomeEstabelecimento(apac.cnes_solicitante) || apac.cnes_solicitante || '';
      const nomeEstabExec = buscarNomeEstabelecimento(apac.cnes_executante) || apac.cnes_executante || '';
      const nomeMedSol = buscarNomeMedico(apac.cns_responsavel) || apac.medico_responsavel || '';
      const nomeMedAut = buscarNomeMedico(apac.cns_autorizador) || apac.nome_autorizador || '';
      const medicoSolCompleto = buscarDadosMedicoCompleto(apac.cns_responsavel);
      const medicoAutCompleto = buscarDadosMedicoCompleto(apac.cns_autorizador);
      const crmSolicitante = medicoSolCompleto?.crm ? ` CRM ${medicoSolCompleto.crm}/${medicoSolCompleto.uf_crm || 'SP'}` : '';
      const crmAutorizador = medicoAutCompleto?.crm ? ` CRM ${medicoAutCompleto.crm}/${medicoAutCompleto.uf_crm || 'SP'}` : '';
      const nomeSolicitantePdf = crmSolicitante
        ? `${nomeMedSol.toUpperCase()}${crmSolicitante}`
        : nomeMedSol.toUpperCase();
      const nomeAutorizadorPdf = crmAutorizador
        ? `${nomeMedAut.toUpperCase()}${crmAutorizador}`
        : nomeMedAut.toUpperCase();
      const nomeProcPrinc = buscarNomeProcedimento(apac.procedimento_principal);

      const procStr = String(apac.procedimento_principal || '').trim();
      let docPacienteRaw = apac.cns_paciente || apac.cpf_paciente || '';
      if (procStr.startsWith('09')) {
        docPacienteRaw = apac.cpf_paciente || '';
      }

      const docPaciente = formatarDocPaciente(docPacienteRaw);

      let endereco = `${apac.logradouro || ''}, ${apac.numero_endereco || ''}`;
      if (apac.complemento) endereco += ` - ${apac.complemento}`;
      if (apac.bairro) endereco += ` - ${apac.bairro}`;

      desenharTexto(page, font, limitarTexto(nomeEstabSol, 65), 13, 32, 9);
      if (compFormatada) {
         desenharTexto(page, fontBold, `COMP.${compFormatada}`, 40, 18, 10);
      }
      desenharTexto(page, font, apac.cnes_solicitante, 168, 32, 9);
      desenharTexto(page, font, limitarTexto(apac.nome_paciente, 65), 13, 46.5, 9);

      if (apac.sexo === 'M') desenharTexto(page, font, 'X', 148.8, 47.5, 7, 3);
      else if (apac.sexo === 'F') desenharTexto(page, font, 'X', 160.8, 47.5, 7, 3);

      desenharTexto(page, font, docPaciente, 13, 55.2, 9);
      desenharTexto(page, font, formatarData(apac.data_nascimento), 112, 55.2, 9);
      desenharTexto(page, font, RACA_COR_MAP[apac.raca_cor] || apac.raca_cor, 148, 55.2, 9);
      desenharTexto(page, font, limitarTexto(apac.nome_mae, 65), 13, 62.7, 9);
      desenharTexto(page, font, limitarTexto(apac.nome_responsavel_paciente || apac.nome_paciente, 65), 13, 72.5, 9);
      desenharTexto(page, font, limitarTexto(endereco.trim().replace(/^,\s*|-\s*$/, ''), 95), 13, 80, 8.5);
      desenharTexto(page, font, 'FRANCA', 13, 88.5, 9);
      desenharTexto(page, font, apac.municipio_codigo, 130, 88.5, 9);
      desenharTexto(page, font, apac.uf_codigo === '35' ? 'SP' : apac.uf_codigo, 155, 88.5, 9);
      desenharTexto(page, font, apac.cep, 167, 88.5, 9);

      desenharTexto(page, font, formatarProcedimento(apac.procedimento_principal), 11.7, 103, 8);
      desenharTexto(page, font, limitarTexto(nomeProcPrinc, 42), 78, 103, 8);
      desenharTexto(page, font, '1', 180, 103, 8);

      const secundarios = (apac.procedimentos || []).filter(p => p.codigo_procedimento !== apac.procedimento_principal).slice(0, 5);
      const ySecundarios = [118.5, 127.5, 136.5, 145.5, 154.5];
      secundarios.forEach((p, idx) => {
        const y = ySecundarios[idx];
        const pSecNome = buscarNomeProcedimento(p.codigo_procedimento);
        desenharTexto(page, font, formatarProcedimento(p.codigo_procedimento), 11.7, y, 8);
        desenharTexto(page, font, limitarTexto(pSecNome, 42), 78, y, 8);
        const qtdInt = parseInt(p.quantidade, 10);
        desenharTexto(page, font, String(isNaN(qtdInt) ? (p.quantidade || '') : qtdInt), 182, y, 8);
      });

      const cidNome = buscarCid(apac.cid_principal);
      desenharTexto(page, font, limitarTexto(cidNome, 60), 14, 173, 9);
      desenharTexto(page, font, apac.cid_principal, 125, 173, 9);

      desenharTexto(page, font, nomeSolicitantePdf, 13, 222, 9);
      desenharTexto(page, font, apac.cns_responsavel, 55, 230, 9);
      desenharTexto(page, font, formatarData(apac.data_inicio_validade), 112, 222, 9);
      desenharTexto(page, font, 'X', 18.8, 230.9, 7, 2);

      desenharTexto(page, font, nomeAutorizadorPdf, 13, 246, 9);
      desenharTexto(page, font, apac.codigo_emissor, 105, 246, 9);
      desenharTexto(page, font, apac.cns_autorizador, 55, 257.5, 9);
      
      desenharTexto(page, font, formatarApacComPontos(apac.numero_apac), 140, 246, 9);
      
      desenharTexto(page, font, formatarData(apac.data_inicio_validade), 13, 270, 9);

      const periodo = `${formatarData(apac.data_inicio_validade)} a ${formatarData(apac.data_fim_validade)}`;
      desenharTexto(page, font, periodo, 145, 270, 7.5);
      desenharTexto(page, font, 'X', 18.8, 257.9, 7, 2);

      desenharTexto(page, font, limitarTexto(nomeEstabExec, 65), 13, 283, 9);
      desenharTexto(page, font, apac.cnes_executante, 165, 283, 9);

      if (medicoSolCompleto && medicoSolCompleto.crm) {
        desenharTexto(page, fontBold, medicoSolCompleto.nome_completo.toUpperCase(), 137.4, 227, 7);
        desenharTexto(page, fontBold, `CRM ${medicoSolCompleto.crm}/${medicoSolCompleto.uf_crm || 'SP'}`, 137.4, 230, 7);
      }
    }

    return await pdfDoc.save();
  }

  function ordenarApacs(apacs, criterio) {
    const lista = [...apacs];
    if (criterio === 'medico_solicitante') {
      return lista.sort((a, b) => {
        const m1 = buscarNomeMedico(a.cns_responsavel) || a.medico_responsavel || '';
        const m2 = buscarNomeMedico(b.cns_responsavel) || b.medico_responsavel || '';
        return m1.localeCompare(m2);
      });
    }
    if (criterio === 'medico_executante') {
      return lista.sort((a, b) => (a.medico_responsavel || '').localeCompare(b.medico_responsavel || ''));
    }
    if (criterio === 'unidade_solicitante') {
      return lista.sort((a, b) => {
        const u1 = buscarNomeEstabelecimento(a.cnes_solicitante) || a.cnes_solicitante || '';
        const u2 = buscarNomeEstabelecimento(b.cnes_solicitante) || b.cnes_solicitante || '';
        return u1.localeCompare(u2);
      });
    }
    if (criterio === 'unidade_executante') {
      return lista.sort((a, b) => {
        const u1 = buscarNomeEstabelecimento(a.cnes_executante) || a.cnes_executante || '';
        const u2 = buscarNomeEstabelecimento(b.cnes_executante) || b.cnes_executante || '';
        return u1.localeCompare(u2);
      });
    }
    return lista;
  }

  function downloadPdf(bytes, filename) {
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async function gerarRelatorioConferenciaXlsx(apacs) {
    const competenciaApac = apacs[0]?.competencia || '';
    const competenciaDigitos = somenteDigitos(competenciaApac);
    const competenciaFallback = /^\d{2}\/\d{4}$/.test(String(competenciaApac))
      ? String(competenciaApac)
      : competenciaDigitos.length === 6
        ? `${competenciaDigitos.substring(4, 6)}/${competenciaDigitos.substring(0, 4)}`
        : '';
    const compLabel = compFormatada || competenciaFallback || 'N/A';
    const compArquivo = compLabel !== 'N/A'
      ? compLabel.replace('/', '_')
      : new Date().toISOString().slice(0, 10);

    if (window.ExcelJS) {
      const wb = new window.ExcelJS.Workbook();
      const ws = wb.addWorksheet('Conferencia OCI', {
        views: [{ state: 'frozen', ySplit: 2 }],
        pageSetup: {
          orientation: 'landscape',
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
          printTitlesRow: '1:2'
        }
      });

      ws.mergeCells('A1:D1');
      ws.getCell('A1').value = `CONFERÊNCIA OCI FÍSICA - COMP. ${compLabel}`;
      ws.getRow(1).height = 30;
      ws.getCell('A1').fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F172A' }
      };
      ws.getCell('A1').font = {
        name: 'Calibri',
        size: 13,
        bold: true,
        color: { argb: 'FFFFFFFF' }
      };
      ws.getCell('A1').alignment = {
        horizontal: 'center',
        vertical: 'middle'
      };

      const headerRow = ws.addRow(['APAC', 'NOME', 'OCI', 'UNIDADE SOLICITANTE']);
      headerRow.height = 24;
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF1E3A5F' }
        };
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: true,
          color: { argb: 'FFFFFFFF' }
        };
        cell.alignment = {
          horizontal: 'center',
          vertical: 'middle'
        };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
        };
      });
      ws.autoFilter = 'A2:D2';

      ws.columns[0].width = 22;
      ws.columns[1].width = 42;
      ws.columns[2].width = 24;
      ws.columns[3].width = 36;

      apacs.forEach((apac, index) => {
        const row = ws.addRow([
          formatarApacComPontos(apac.numero_apac),
          (apac.nome_paciente || '').trim().toUpperCase(),
          buscarTipoOci(apac.procedimento_principal),
          buscarNomeEstabelecimento(apac.cnes_solicitante) || apac.cnes_solicitante || ''
        ]);
        row.height = 20;

        row.eachCell((cell, colNumber) => {
          if (index % 2 === 0) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFF8FAFC' }
            };
          }
          cell.font = {
            name: 'Calibri',
            size: 10,
            color: { argb: 'FF0F172A' }
          };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
          };

          if (colNumber === 1) {
            cell.numFmt = '@';
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
          } else if (colNumber === 2 || colNumber === 4) {
            cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
          } else if (colNumber === 3) {
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
          }
        });
      });

      const totalRow = ws.addRow(['TOTAL DE APACs', apacs.length, '', '']);
      totalRow.height = 22;
      totalRow.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE2E8F0' }
        };
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: true,
          color: { argb: 'FF0F172A' }
        };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF0F172A' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
        };
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Conferencia_OCI_Fisica_${compArquivo}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      return;
    }

    if (typeof XLSX === 'undefined') {
      window.GestorOCI.UI.showToast('warning', 'A biblioteca XLSX não está disponível. O relatório de conferência não foi gerado.');
      return;
    }

    const linhas = [
      [`CONFERÊNCIA OCI FÍSICA - COMP. ${compLabel}`],
      ['APAC', 'NOME', 'OCI', 'UNIDADE SOLICITANTE'],
      ...apacs.map(apac => [
        String(formatarApacComPontos(apac.numero_apac) || ''),
        (apac.nome_paciente || '').trim().toUpperCase(),
        buscarTipoOci(apac.procedimento_principal),
        buscarNomeEstabelecimento(apac.cnes_solicitante) || apac.cnes_solicitante || ''
      ])
    ];
    const ws = XLSX.utils.aoa_to_sheet(linhas);
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }];
    ws['!cols'] = [{ wch: 22 }, { wch: 38 }, { wch: 24 }, { wch: 34 }];

    apacs.forEach((apac, index) => {
      const cell = ws[`A${index + 3}`];
      if (cell) cell.t = 's';
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Conferencia OCI');
    XLSX.writeFile(wb, `Conferencia_OCI_Fisica_${compArquivo}.xlsx`);
  }

  let compFormatada = '';
  let apacsCarregadas = [];

  function initUI() {
    const dropzoneTxt = document.getElementById('dropzone-txt');
    const inputRemessa = document.getElementById('input-remessa-txt');
    const triggerBtn = document.getElementById('trigger-upload-txt');
    const statusTxt = document.getElementById('status-remessa-txt');
    const painelFiltros = document.getElementById('painel-filtros-apac');
    const listaProc = document.getElementById('lista-procedimentos-txt');

    triggerBtn?.addEventListener('click', () => inputRemessa?.click());
    dropzoneTxt?.addEventListener('click', (e) => {
      if (e.target !== triggerBtn && e.target !== inputRemessa) inputRemessa?.click();
    });

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      dropzoneTxt?.addEventListener(eventName, (e) => { e.preventDefault(); e.stopPropagation(); }, false);
    });

    dropzoneTxt?.addEventListener('dragover', () => dropzoneTxt.classList.add('dragover'));
    dropzoneTxt?.addEventListener('dragleave', () => dropzoneTxt.classList.remove('dragover'));
    
    dropzoneTxt?.addEventListener('drop', (e) => {
      dropzoneTxt.classList.remove('dragover');
      const dt = e.dataTransfer;
      if (dt && dt.files.length) processarArquivoTxt(dt.files[0]);
    });

    inputRemessa?.addEventListener('change', (e) => {
      if (e.target.files.length) processarArquivoTxt(e.target.files[0]);
    });

    function processarArquivoTxt(file) {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.txt')) {
        window.GestorOCI.UI.showToast('error', 'Formato inválido. Por favor, selecione um arquivo .txt.');
        return;
      }
      
      statusTxt.textContent = 'Lendo e processando remessa...';

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const resultado = parseRemessaTxt(e.target.result);
          apacsCarregadas = resultado.apacs;

          if (apacsCarregadas.length === 0) {
            statusTxt.innerHTML = '<span style="color: #ef4444;">Nenhum registro de APAC encontrado no arquivo.</span>';
            painelFiltros.classList.add('hidden');
            return;
          }

          statusTxt.innerHTML = `Lote lido com sucesso! &nbsp;|&nbsp; <strong style="color:var(--color-primary)">Competência:</strong> ${resultado.header.competencia || 'N/A'} &nbsp;|&nbsp; <strong style="color:var(--color-primary)">Total de APACs:</strong> ${apacsCarregadas.length}`;
          painelFiltros.classList.remove('hidden');

          const procsUnicos = [...new Set(apacsCarregadas.map(a => a.procedimento_principal))];
          listaProc.innerHTML = '';

          procsUnicos.forEach(cod => {
            const nome = buscarNomeProcedimento(cod) || 'Descrição indisponível no catálogo';
            const qtd = apacsCarregadas.filter(a => a.procedimento_principal === cod).length;

            const div = document.createElement('div');
            div.style.cssText = `
              display: flex; align-items: center; gap: 12px; padding: 12px 16px; 
              background: var(--bg-surface, #1e293b); border: 1px solid var(--border-color, #334155); 
              border-radius: 8px; cursor: pointer; transition: border-color 0.2s;
            `;
            
            div.addEventListener('click', (ev) => {
              if(ev.target.tagName !== 'INPUT') {
                const cb = div.querySelector('input');
                cb.checked = !cb.checked;
              }
            });

            div.innerHTML = `
              <input type="checkbox" id="proc-${cod}" value="${cod}" checked style="width: 18px; height: 18px; cursor: pointer; accent-color: var(--color-primary);" />
              <div style="flex: 1; display: flex; flex-direction: column;">
                <strong style="color: var(--color-primary); font-size: 0.95rem; font-family: monospace;">${formatarProcedimento(cod)}</strong>
                <span style="color: #cbd5e1; font-size: 0.85rem; margin-top: 4px; line-height: 1.3;">${nome}</span>
              </div>
              <div style="background: rgba(0, 224, 255, 0.1); color: var(--color-primary); padding: 4px 10px; border-radius: 9999px; font-size: 0.75rem; font-weight: bold; white-space: nowrap;">
                ${qtd} APAC(s)
              </div>
            `;
            listaProc.appendChild(div);
          });
        } catch (err) {
          statusTxt.textContent = 'Falha ao processar o arquivo.';
          window.GestorOCI.UI.showToast('error', 'Erro ao ler arquivo: ' + err.message);
        }
      };
      reader.readAsText(file, 'ISO-8859-1');
    }

    document.getElementById('btn-marcar-todos-proc')?.addEventListener('click', () => {
      listaProc.querySelectorAll('input[type="checkbox"]').forEach(c => c.checked = true);
    });

    document.getElementById('btn-desmarcar-todos-proc')?.addEventListener('click', () => {
      listaProc.querySelectorAll('input[type="checkbox"]').forEach(c => c.checked = false);
    });

    document.getElementById('btn-gerar-pdf-apac')?.addEventListener('click', async () => {
      const procsSelecionados = Array.from(listaProc.querySelectorAll('input[type="checkbox"]:checked')).map(c => c.value);
      if (procsSelecionados.length === 0) {
        window.GestorOCI.UI.showToast('error', 'Selecione pelo menos um procedimento.');
        return;
      }

      const originalBtnText = document.getElementById('btn-gerar-pdf-apac').innerHTML;
      document.getElementById('btn-gerar-pdf-apac').innerHTML = '⏳ GERANDO PDF... (Aguarde)';
      document.getElementById('btn-gerar-pdf-apac').style.pointerEvents = 'none';

      let apacsFiltradas = apacsCarregadas.filter(a => procsSelecionados.includes(a.procedimento_principal));
      const criterio = document.getElementById('select-ordenacao-apac')?.value;
      apacsFiltradas = ordenarApacs(apacsFiltradas, criterio);
      const medicosSemCrm = apacsFiltradas.filter(a => {
        const med = buscarDadosMedicoCompleto(a.cns_responsavel);
        return !med || !med.crm;
      });
      if (medicosSemCrm.length > 0) {
        window.GestorOCI.UI.showToast('warning', `Atenção: ${medicosSemCrm.length} APAC(s) têm médicos sem CRM cadastrado. A assinatura sairá incompleta no PDF.`);
      }

      try {
        const resp = await fetch(TEMPLATE_PATH);
        if (!resp.ok) throw new Error(`Não foi possível carregar o espelho em ${TEMPLATE_PATH}`);
        const templateBytes = await resp.arrayBuffer();

        const modo = document.getElementById('select-modo-exportacao')?.value;

        if (modo === 'unico') {
          const pdfBytes = await gerarPdfApacs(apacsFiltradas, templateBytes);
          downloadPdf(pdfBytes, `APACs_Fisicas_${new Date().toISOString().slice(0, 10)}.pdf`);
        } else {
          for (const cod of procsSelecionados) {
            const lote = apacsFiltradas.filter(a => a.procedimento_principal === cod);
            if (lote.length > 0) {
              const pdfBytes = await gerarPdfApacs(lote, templateBytes);
              downloadPdf(pdfBytes, `APAC_${cod}_${new Date().toISOString().slice(0, 10)}.pdf`);
            }
          }
        }
        setTimeout(() => gerarRelatorioConferenciaXlsx(apacsFiltradas), 400);
        window.GestorOCI.UI.showToast('success', 'PDF e relatório de conferência (.xlsx) gerados com sucesso!');
      } catch (err) {
        window.GestorOCI.UI.showToast('error', 'Erro ao gerar PDF: ' + err.message);
      } finally {
        document.getElementById('btn-gerar-pdf-apac').innerHTML = originalBtnText;
        document.getElementById('btn-gerar-pdf-apac').style.pointerEvents = 'auto';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', initUI);
  global.GestorOCIApacPdf = { parseRemessaTxt, gerarPdfApacs, gerarRelatorioConferenciaXlsx };
})(window);