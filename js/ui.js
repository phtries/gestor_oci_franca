(function (global) {
  function limparNomeMedico(nome) {
    return String(nome ?? '')
      .replace(/\bpreceptor(?:a)?\b[\s\-\/:]*|[\(\[\{]\s*preceptor(?:a)?\s*[\)\]\}][\s\-\/:]*/gi, '')
      .replace(/[\(\[\{]\s*[,;]?\s*[\)\]\}]/g, '')
      .replace(/\s*[\-\/:]\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const ui = {
    procedimentosCarrinho: [],

    abrirNovaApacManual(state = this.currentState) {
      const idManual = `manual_${Date.now()}`;
      const novaLinha = {
        id: idManual,
        _id: idManual,
        selected: true,
        _selecionado: true,
        nome: '',
        paciente: '',
        mae: '',
        cpf: '',
        data_nascimento: '',
        sexo: 'M',
        raca: '99',
        raca_cor: '',
        contato: '',
        cep: '',
        endereco: '',
        numero: '',
        bairro: '',
        municipio: 'FRANCA',
        uf: 'SP',
        oci: '',
        medico_solicitante: '',
        unidade_solicitante: '',
        medico_executante: '',
        unidade_executante: '',
        unidade_exame: '',
        cid: '',
        procedimentos: [],
        data_solicitacao: new Date().toISOString().slice(0, 10),
        is_manual: true
      };

      this.fillRemessaForm(novaLinha, state);
      const modal = document.getElementById('modal-remessa');
      if (modal) {
        modal.classList.remove('hidden');
        modal.setAttribute('aria-hidden', 'false');
      }
      const title = document.getElementById('remessa-modal-title');
      if (title) title.textContent = 'Nova APAC Manual';
      return novaLinha;
    },

    setFiltroErro(erro) {
      this.filtroErroAtivo = erro;
      if (this.estadoRemessa) {
        this.renderRemessaTable(this.estadoRemessa, this.filtroRemessa);
      }
    },

    initTabs() {
      const handleErrorFilter = (event) => {
        const filterButton = event.target.closest('[data-error-filter]');
        if (!filterButton) return;
        if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
        if (event.type === 'keydown') event.preventDefault();
        this.setFiltroErro(filterButton.dataset.errorFilter || null);
      };
      document.addEventListener('click', handleErrorFilter);
      document.addEventListener('keydown', handleErrorFilter);
      document.getElementById('conf-oci')?.addEventListener('change', (event) => {
        const procedimentos = this.getProcedimentosCarrinho();
        this.atualizarCarrinhoOci({
          ...this.remessaRowAtual,
          oci: event.target.value,
          procedimentos,
          procedimentos_extras: procedimentos.filter((item) => item.extra_sigtap)
        });
      });
      document.getElementById('btn-add-sigtap')?.addEventListener('click', () => {
        this.adicionarSigtapAoCarrinho();
      });
      const btnToggleSigtap = document.getElementById('btn-toggle-sigtap');
      const panelSigtap = document.getElementById('panel-sigtap');
      if (btnToggleSigtap && panelSigtap) {
        btnToggleSigtap.addEventListener('click', () => {
          panelSigtap.style.display = panelSigtap.style.display === 'none' ? 'block' : 'none';
        });
      }
      document.getElementById('cart-procedimentos')?.addEventListener('click', (event) => {
        const button = event.target.closest('[data-remove-procedure]');
        if (!button) return;
        const index = Number(button.dataset.removeProcedure);
        if (!Number.isInteger(index)) return;
        this.removerDoCarrinho(index);
      });
      document.getElementById('cart-procedimentos')?.addEventListener('change', (event) => {
        const dynamicSelect = event.target.closest('[data-dynamic-procedure]');
        if (dynamicSelect) {
          const index = Number(dynamicSelect.dataset.dynamicProcedure);
          const option = dynamicSelect.options[dynamicSelect.selectedIndex];
          this.atualizarCodigoDinamico(index, dynamicSelect.value, option?.text || '');
          return;
        }

        const input = event.target.closest('[data-procedure-quantity]');
        if (!input) return;
        const index = Number(input.dataset.procedureQuantity);
        const quantity = Number(input.value);
        if (!Number.isInteger(index) || !Number.isInteger(quantity) || quantity < 1) {
          input.value = String(this.procedimentosCarrinho[index]?.qtd_padrao || 1);
          return;
        }
        if (this.procedimentosCarrinho[index]) {
          this.procedimentosCarrinho[index].qtd_padrao = quantity;
        }
      });

      // Navegação entre Abas Principais
      document.querySelectorAll('.tab-nav .tab-button').forEach((button) => {
        button.addEventListener('click', () => {
          const tabName = button.getAttribute('data-tab');
          if (!tabName) return;

          document.querySelectorAll('.tab-nav .tab-button').forEach((b) => b.classList.remove('active'));
          button.classList.add('active');

          document.querySelectorAll('.main-content .tab-panel').forEach((panel) => panel.classList.remove('active'));
          const targetPanel = document.getElementById(`tab-${tabName}`);
          if (targetPanel) {
            targetPanel.classList.add('active');
          }
        });
      });

      // Navegação entre Subabas das Tabelas Auxiliares
      document.querySelectorAll('.subtabs .subtab-button').forEach((button) => {
        button.addEventListener('click', () => {
          const subtabName = button.getAttribute('data-subtab');
          if (!subtabName) return;

          document.querySelectorAll('.subtabs .subtab-button').forEach((b) => b.classList.remove('active'));
          button.classList.add('active');

          document.querySelectorAll('.subtab-panel').forEach((panel) => panel.classList.remove('active'));
          const targetSubpanel = document.getElementById(`subtab-${subtabName}`);
          if (targetSubpanel) {
            targetSubpanel.classList.add('active');
          }
        });
      });

      // Navegação nas Abas Internas do Modal de Conferência
      document.querySelectorAll('#remessa-tabs .quick-tab').forEach((button) => {
        button.addEventListener('click', () => {
          const panelName = button.getAttribute('data-remessa-tab');
          if (!panelName) return;

          document.querySelectorAll('#remessa-tabs .quick-tab').forEach((b) => b.classList.remove('active'));
          button.classList.add('active');

          document.querySelectorAll('.quick-tab-panel').forEach((panel) => panel.classList.remove('active'));
          const target = document.querySelector(`[data-remessa-panel="${panelName}"]`);
          if (target) {
            target.classList.add('active');
          }
        });
      });
    },

    popularDatalistSigtap() {
      const datalist = document.getElementById('lista-sigtap');
      const sigtap = window.GestorOCI_Sigtap;
      if (!datalist || !sigtap || typeof sigtap !== 'object') return;
      if (this.sigtapDatalist === sigtap) return;

      datalist.innerHTML = Object.keys(sigtap).map((codigo) => {
        const nome = sigtap[codigo]?.nome || '';
        return `<option value="${this.escapeHtml(codigo)} - ${this.escapeHtml(nome)}"></option>`;
      }).join('');
      this.sigtapDatalist = sigtap;
    },

    atualizarCarrinhoOci(row = {}) {
      const selectOci = document.getElementById('conf-oci');
      const tipoOci = selectOci?.value || row.oci || '';
      const regraOci = this.obterCatalogoOci(tipoOci);
      this.exameImportadoAtual = String(row.exame || '');
      const unidadeExecutante = String(row.unidade_executante || '').trim().toUpperCase();
      const unidadeExame = String(row.unidade_exame || '').trim().toUpperCase();
      const recebeuUnidades = row.unidade_executante !== undefined || row.unidade_exame !== undefined;
      const isTerceiroDefault = recebeuUnidades
        ? !!(unidadeExecutante && unidadeExame && unidadeExecutante !== unidadeExame)
        : !!this.isTerceiroDefaultOci;
      this.isTerceiroDefaultOci = isTerceiroDefault;
      const procedimentosAtuais = Array.isArray(row.procedimentos) ? row.procedimentos : [];
      const mesmaOciOriginal = row.oci_original === tipoOci;
      const extrasSalvos = mesmaOciOriginal && Array.isArray(row.procedimentos_extras)
        ? row.procedimentos_extras.map((item) => ({
          ...item,
          cod_procedimento: item.cod_procedimento || item.codigo || item.cod || '',
          nome_procedimento: item.nome_procedimento || item.nome || '',
          qtd_padrao: item.qtd_padrao ?? item.quantidade ?? item.qtd ?? 1,
          extra_sigtap: true,
          codigo: item.cod_procedimento || item.codigo || item.cod || '',
          nome: item.nome_procedimento || item.nome || '',
          quantidade: item.qtd_padrao ?? item.quantidade ?? item.qtd ?? 1,
          tipo: 'Extra',
          is_terceiro: item.is_terceiro !== undefined
            ? item.is_terceiro
            : (item.exige_terceiro !== undefined ? item.exige_terceiro : true)
        }))
        : [];
      const procedimentosMantidos = mesmaOciOriginal
        ? procedimentosAtuais
        : procedimentosAtuais.filter((item) => !item.extra_sigtap);
      const procedimentosSalvos = [...procedimentosMantidos, ...extrasSalvos];
      const procedimentosUnicos = procedimentosSalvos.filter((item, index, list) => {
        const codigo = String(item.cod_procedimento || item.codigo || item.cod || '');
        return codigo && list.findIndex((other) => String(other.cod_procedimento || other.codigo || other.cod || '') === codigo) === index;
      });
      this.selecionarOci(tipoOci, procedimentosUnicos, isTerceiroDefault);
      this.procedimentoPrincipalAtual = regraOci ? {
        codigo: regraOci.codigo_oci || regraOci.cod_principal || '',
        nome: regraOci.nome_oci || tipoOci,
        quantidade: 1,
        tipo: 'Principal',
        is_terceiro: false
      } : null;
      if (this.procedimentoPrincipalAtual) {
        this.procedimentosCarrinho.unshift(this.procedimentoPrincipalAtual);
      }
      this.renderizarCarrinhoTabela();
    },

    renderizarCarrinhoTabela() {
      const tbody = document.getElementById('cart-procedimentos');
      if (!tbody) return;
      tbody.innerHTML = this.procedimentosCarrinho.map((p, index) => {
        const isPrincipal = p.tipo === 'Principal';
        const isObrig = p.tipo === 'Obrigatório';
        const isDinamico = String(p.codigo || p.cod_procedimento || '').toUpperCase() === 'DINAMICO_RX';
        const codHtml = isDinamico
          ? (p.codigo_real
            ? `<strong>${this.escapeHtml(p.codigo_real)}</strong>`
            : '<span style="color:#f59e0b; font-weight:bold;">PENDENTE</span>')
          : `<strong>${this.escapeHtml(p.codigo || p.cod_procedimento || '')}</strong>`;
        let nomeHtml = this.escapeHtml(p.nome || p.nome_procedimento || '');
        if (isDinamico) {
          const opcoesRx = Array.isArray(this.currentState?.exames_ortopedia)
            ? this.currentState.exames_ortopedia
            : [];
          const optionsStr = opcoesRx.map((rx) => {
            const codigoRx = rx.codigo || rx.cod || '';
            const descricaoRx = rx.nome || rx.descricao || '';
            const value = String(codigoRx);
            return `<option value="${this.escapeHtml(value)}" ${String(p.codigo_real || '') === value ? 'selected' : ''}>${this.escapeHtml(`${value} - ${descricaoRx}`)}</option>`;
          }).join('');
          nomeHtml = `<select data-dynamic-procedure="${index}" aria-label="Selecione o Raio-X realizado" style="width: 100%; padding: 4px; background: #1e293b; color: white; border: 1px solid #334155; border-radius: 4px;">
            <option value="">-- Selecione o Raio-X Realizado --</option>${optionsStr}
          </select>`;
        }
        return `<tr>
          <td>${codHtml}</td>
          <td style="white-space: normal;">${nomeHtml}</td>
          <td><input type="number" min="1" value="${this.escapeHtml(p.quantidade ?? p.qtd_padrao ?? 1)}" style="width: 50px; padding: 2px; background: #1e293b; color: white; border: 1px solid #334155; text-align: center;" onchange="window.GestorOCI.UI.atualizarQtdCarrinho(${index}, this.value)" ${isPrincipal ? 'disabled' : ''}></td>
          <td style="text-align: center;">${isPrincipal ? '-' : `<input type="checkbox" ${p.is_terceiro ? 'checked' : ''} onchange="window.GestorOCI.UI.toggleTerceiroCarrinho(${index}, this.checked)">`}</td>
          <td>${isPrincipal
            ? '<span style="color:#38bdf8; font-size:10px; font-weight:bold;">OCI BASE</span>'
            : (isObrig ? '<span style="color:#94a3b8; font-size:10px;">Obrigatório</span>' : `<button type="button" class="action-btn delete" style="padding: 2px 6px; font-size: 10px;" onclick="window.GestorOCI.UI.removerDoCarrinho(${index})">X</button>`)}</td>
        </tr>`;
      }).join('');
      this.verificarBloqueioUnidadeTerceirizada();
    },

    removerDoCarrinho(index) {
      if (!Number.isInteger(index) || !this.procedimentosCarrinho[index]?.extra_sigtap) return;
      this.procedimentosCarrinho.splice(index, 1);
      this.renderizarCarrinhoTabela();
    },

    atualizarQtdCarrinho(index, qtd) {
      const item = this.procedimentosCarrinho[index];
      if (!item) return;
      const quantidade = Number.parseInt(qtd, 10) || 1;
      item.quantidade = quantidade;
      item.qtd_padrao = quantidade;
    },

    toggleTerceiroCarrinho(index, isChecked) {
      const item = this.procedimentosCarrinho[index];
      if (!item) return;
      item.is_terceiro = !!isChecked;
      item.exige_terceiro = !!isChecked;
      this.verificarBloqueioUnidadeTerceirizada();
    },

    atualizarCodigoDinamico(index, cod, texto) {
      const procedimento = this.procedimentosCarrinho[index];
      if (!procedimento || String(procedimento.codigo || procedimento.cod_procedimento || '').toUpperCase() !== 'DINAMICO_RX') return;
      procedimento.codigo_real = cod || null;
      procedimento.nome_real = cod ? texto.split(' - ').slice(1).join(' - ') : null;
      this.renderizarCarrinhoTabela();
    },

    verificarBloqueioUnidadeTerceirizada() {
      const selectUnidadeExame = document.getElementById('conf-uni-exame');
      if (!selectUnidadeExame) return;
      const temAlgumTerceiro = this.procedimentosCarrinho.some((item) => item.is_terceiro);
      selectUnidadeExame.disabled = !temAlgumTerceiro;
      if (!temAlgumTerceiro) {
        selectUnidadeExame.value = '';
      }
    },

    obterCatalogoOci(tipoOci) {
      const ocis = this.currentState?.procedimentos_oci || [];
      return ocis.find((item) => (item.tipo_oci || item.especialidade) === tipoOci) || null;
    },

    preencherSelectOci(tipoOci = '') {
      const select = document.getElementById('conf-oci');
      if (!select) return;

      const ocis = Array.isArray(this.currentState?.procedimentos_oci) ? this.currentState.procedimentos_oci : [];
      select.innerHTML = '<option value="">Selecione a OCI</option>' + ocis.map((item) => {
        const tipo = item.tipo_oci || item.especialidade || '';
        const nome = item.nome_oci || tipo;
        return `<option value="${this.escapeHtml(tipo)}">${this.escapeHtml(nome)}</option>`;
      }).join('');
      select.value = tipoOci;
    },

    selecionarOci(tipoOci, existingProcedures = this.procedimentosCarrinho, isTerceiroDefault = false) {
      const catalog = this.obterCatalogoOci(tipoOci);
      const listaObrigatoria = catalog?.lista_procedimentos || catalog?.procedimentos_secundarios;
      const obrigatorios = Array.isArray(listaObrigatoria)
        ? listaObrigatoria.map((item) => {
          const codigo = item.cod_procedimento || item.codigo || item.cod || '';
          const nome = item.nome_procedimento || item.nome || '';
          const procedimentoSalvo = existingProcedures.find((saved) =>
            saved.tipo !== 'Principal'
            && !saved.extra_sigtap
            && String(saved.cod_procedimento || saved.codigo || saved.cod || '') === String(codigo)
          );
          const quantidade = procedimentoSalvo?.qtd_padrao
            ?? procedimentoSalvo?.quantidade
            ?? item.qtd_padrao
            ?? item.quantidade
            ?? item.qtd
            ?? 1;
          let codigoReal = procedimentoSalvo?.codigo_real || null;
          let nomeReal = procedimentoSalvo?.nome_real || null;
          if (String(codigo).toUpperCase() === 'DINAMICO_RX' && !codigoReal) {
            const exameImportado = this.exameImportadoAtual.match(/\d{10}/)?.[0] || this.exameImportadoAtual.replace(/\D/g, '').slice(0, 10);
            const examesOrtopedia = Array.isArray(this.currentState?.exames_ortopedia)
              ? this.currentState.exames_ortopedia
              : [];
            const exameEncontrado = examesOrtopedia.find((exame) => (
              String(exame.codigo || exame.cod || '').replace(/\D/g, '') === exameImportado
            ));
            if (exameEncontrado) {
              codigoReal = exameEncontrado.codigo || exameEncontrado.cod;
              nomeReal = exameEncontrado.nome || exameEncontrado.descricao || null;
            }
          }
          return {
            ...item,
            cod_procedimento: codigo,
            nome_procedimento: nome,
            qtd_padrao: quantidade,
            extra_sigtap: false,
            is_terceiro: procedimentoSalvo?.is_terceiro
              ?? item.is_terceiro
              ?? item.exige_terceiro
              ?? isTerceiroDefault,
            codigo,
            nome,
            quantidade,
            codigo_real: codigoReal,
            nome_real: nomeReal,
            tipo: 'Obrigatório'
          };
        })
        : [];
      const extras = Array.isArray(existingProcedures)
        ? existingProcedures.filter((item) => item.extra_sigtap)
        : [];
      this.procedimentoPrincipalAtual = catalog ? {
        cod_procedimento: catalog.cod_principal || catalog.codigo_oci || '',
        nome_procedimento: catalog.nome_oci || tipoOci,
        qtd_padrao: 1
      } : null;
      this.procedimentosCarrinho = [
        ...obrigatorios,
        ...extras.filter((extra) => !obrigatorios.some((item) => item.cod_procedimento === extra.cod_procedimento))
      ];
      this.renderizarCarrinhoTabela();
    },

    adicionarSigtapAoCarrinho() {
      const input = document.getElementById('busca-sigtap');
      const valor = String(input?.value || '').trim();
      const codigo = valor.match(/^(\d{10})/)?.[1];
      const procedimento = codigo ? window.GestorOCI_Sigtap?.[codigo] : null;

      if (!procedimento) {
        this.showToast('error', 'Selecione um procedimento SIGTAP válido.');
        return;
      }

      if (this.procedimentosCarrinho.some((item) => String(item.cod_procedimento || item.cod) === codigo)) {
        this.showToast('warning', 'Este procedimento já está no carrinho.');
        return;
      }

      this.procedimentosCarrinho.push({
        cod_procedimento: codigo,
        nome_procedimento: procedimento.nome || '',
        qtd_padrao: 1,
        exige_terceiro: false,
        extra_sigtap: true,
        codigo,
        nome: procedimento.nome || '',
        quantidade: 1,
        tipo: 'Extra',
        is_terceiro: false
      });
      this.renderizarCarrinhoTabela();
      input.value = '';
    },

    renderCarrinhoProcedimentos() {
      this.renderizarCarrinhoTabela();
    },

    getProcedimentosCarrinho() {
      return (Array.isArray(this.procedimentosCarrinho) ? this.procedimentosCarrinho : []).map((item) => ({ ...item }));
    },

    showToast(type, message) {
      const container = document.getElementById('toast-container');
      if (!container) return;

      const toast = document.createElement('div');
      toast.className = `toast ${type || 'success'}`;
      toast.textContent = message;
      container.appendChild(toast);

      setTimeout(() => {
        toast.remove();
      }, 2600);
    },

    setStatusLabel(label) {
      const el = document.getElementById('storage-status');
      if (el) el.textContent = label;
    },

    renderStats(state) {
      const medicos = Array.isArray(state.medicos) ? state.medicos.length : 0;
      const estabelecimentos = Array.isArray(state.estabelecimentos) ? state.estabelecimentos.length : 0;
      const procedimentos = Array.isArray(state.procedimentos_oci) ? state.procedimentos_oci.length : 0;
      const numeracoes = Array.isArray(state.numeracoes_apac?.lista) ? state.numeracoes_apac.lista.length : 0;

      const saldoEl = document.getElementById('numeracao-saldo');
      if (saldoEl) saldoEl.textContent = String(numeracoes);
    },

    renderSummary(state) {
      const rows = Array.isArray(state.remessaRows) ? state.remessaRows : [];
      const total = rows.length;
      const valid = rows.filter((item) => item.status === 'valid').length;
      const pendentes = rows.filter((item) => item.status === 'warning' || item.status === 'invalid').length;
      const numeracoes = Array.isArray(state.numeracoes_apac?.lista) ? state.numeracoes_apac.lista.length : 0;
      const summary = document.getElementById('summary-cards');

      if (!summary) return;

      summary.innerHTML = `
        <div class="summary-card">
          <small>Total Carregado</small>
          <strong>${total}</strong>
        </div>
        <div class="summary-card">
          <small>Prontos para Faturar</small>
          <strong>${valid}</strong>
        </div>
        <div class="summary-card">
          <small>Com Pendências / Inválidos</small>
          <strong>${pendentes}</strong>
        </div>
        <div class="summary-card">
          <small>Numerações Disponíveis</small>
          <strong>${numeracoes}</strong>
        </div>
      `;
    },

    renderMedicosTable(state, filters = {}) {
      const tbody = document.getElementById('table-medicos');
      if (!tbody) return;

      const query = String(filters.q || '').trim().toLowerCase();
      const rows = (state.medicos || [])
        .filter((item) => {
          if (!query) return true;
          const haystack = `${item.nome_completo || ''} ${item.cartao_sus || ''}`.toLowerCase();
          return haystack.includes(query);
        })
        .sort((a, b) => (a.nome_completo || '').localeCompare(b.nome_completo || '', 'pt-BR', { sensitivity: 'base' }));

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-state">Nenhum médico encontrado.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map((item) => `
        <tr>
          <td>${this.escapeHtml(item.nome_completo || '')}</td>
          <td>${this.escapeHtml(item.cartao_sus || '')}</td>
          <td>${this.escapeHtml(item.crm || '')}/${this.escapeHtml(item.uf_crm || 'SP')}</td>
          <td>${this.escapeHtml(item.cbo || '')}</td>
          <td>
            <div class="row-actions">
              <button class="action-btn" type="button" data-edit="medico" data-id="${item.id}">Editar</button>
              <button class="action-btn delete" type="button" data-delete="medico" data-id="${item.id}">Excluir</button>
            </div>
          </td>
        </tr>
      `).join('');
    },

    renderEstabelecimentosTable(state, filters = {}) {
      const tbody = document.getElementById('table-estabelecimentos');
      if (!tbody) return;

      const query = String(filters.q || '').trim().toLowerCase();
      const rows = (state.estabelecimentos || [])
        .filter((item) => {
          if (!query) return true;
          const haystack = `${item.nome_fantasia || ''} ${item.cnes || ''}`.toLowerCase();
          return haystack.includes(query);
        })
        .sort((a, b) => (a.nome_fantasia || '').localeCompare(b.nome_fantasia || '', 'pt-BR', { sensitivity: 'base' }));

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Nenhuma unidade encontrada.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map((item) => `
        <tr>
          <td>${this.escapeHtml(item.nome_fantasia || '')}</td>
          <td>${this.escapeHtml(item.cnes || '')}</td>
          <td>${this.escapeHtml(item.municipio_ibge || '')}</td>
          <td>
            <div class="row-actions">
              <button class="action-btn" type="button" data-edit="estabelecimento" data-id="${item.id}">Editar</button>
              <button class="action-btn delete" type="button" data-delete="estabelecimento" data-id="${item.id}">Excluir</button>
            </div>
          </td>
        </tr>
      `).join('');
    },

    renderExamesTable(state, filters = {}) {
      const tbody = document.getElementById('table-exames');
      if (!tbody) return;

      const query = String(filters.q || '').trim().toLowerCase();
      const rows = (state.exames_ortopedia || [])
        .filter((item) => {
          if (!query) return true;
          const haystack = `${item.cod || ''} ${item.nome || ''}`.toLowerCase();
          return haystack.includes(query);
        })
        .sort((a, b) => (a.cod || '').localeCompare(b.cod || '', 'pt-BR', { sensitivity: 'base' }));

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="3" class="empty-state">Nenhum exame de radiologia encontrado.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map((item) => `
        <tr>
          <td><code>${this.escapeHtml(item.cod || '')}</code></td>
          <td>${this.escapeHtml(item.nome || '')}</td>
          <td>
            <div class="row-actions">
              <button class="action-btn" type="button" data-edit="exame" data-id="${item.id}">Editar</button>
              <button class="action-btn delete" type="button" data-delete="exame" data-id="${item.id}">Excluir</button>
            </div>
          </td>
        </tr>
      `).join('');
    },

    renderCatalogo(state, filters = {}) {
      const container = document.getElementById('catalogo-oci');
      if (!container) return;

      const query = String(filters.q || '').trim().toLowerCase();
      const items = (state.procedimentos_oci || [])
        .filter((item) => {
          if (!query) return true;
          const haystack = `${item.tipo_oci || item.especialidade || ''} ${item.cod_principal || item.codigo_oci || ''} ${item.nome_oci || ''}`.toLowerCase();
          return haystack.includes(query);
        })
        .sort((a, b) => (a.nome_oci || '').localeCompare(b.nome_oci || '', 'pt-BR', { sensitivity: 'base' }));

      if (!items.length) {
        container.innerHTML = '<div class="empty-state">Nenhum procedimento encontrado.</div>';
        return;
      }

      container.innerHTML = items.map((item) => {
        const procedimentos = Array.isArray(item.lista_procedimentos)
          ? item.lista_procedimentos
          : (Array.isArray(item.procedimentos_secundarios) ? item.procedimentos_secundarios : []);
        const listaHtml = procedimentos.map((procedure) => `
          <div class="oci-procedimento">
            <strong>${this.escapeHtml(procedure.codigo || procedure.cod_procedimento || '')} — ${this.escapeHtml(procedure.nome || procedure.nome_procedimento || '')}</strong><br>
            Qtd padrão: ${this.escapeHtml(procedure.quantidade ?? procedure.qtd_padrao ?? 0)}
          </div>
        `).join('') || '<div class="oci-procedimento">Sem procedimentos secundários.</div>';
        const cids = String(item.cids_permitidos || '')
          .split(',')
          .map((cid) => cid.trim())
          .filter(Boolean);
        const cidsHtml = cids.length
          ? cids.map((cid) => `<span class="oci-cid">${this.escapeHtml(cid)}</span>`).join('')
          : '<em>Qualquer CID</em>';

        return `
          <div class="oci-card-container">
            <div class="oci-card-inner">
              <div class="oci-card oci-card-front">
                <header>
                  <h4>${this.escapeHtml(item.nome_oci || item.tipo_oci || 'OCI')}</h4>
                  <span class="oci-tag">${this.escapeHtml(item.especialidade || item.tipo_oci || '')}</span>
                </header>
                <div class="oci-meta">
                  <div><strong>Código:</strong> ${this.escapeHtml(item.codigo_oci || item.cod_principal || '')}</div>
                </div>
                <div class="oci-procedimentos-lista">${listaHtml}</div>
                <div class="row-actions">
                  <button class="action-btn" type="button" data-edit="procedimento" data-id="${this.escapeHtml(item.id || '')}">Editar</button>
                  <button class="action-btn delete" type="button" data-delete="procedimento" data-id="${this.escapeHtml(item.id || '')}">Excluir</button>
                  <button class="action-btn flip-btn" type="button" data-flip-card aria-label="Ver regras de auditoria">Ver Regras ➔</button>
                </div>
              </div>

              <div class="oci-card oci-card-back">
                <h3>Regras de Auditoria</h3>
                <div class="oci-audit-rules">
                  <p><strong>Idade Permitida:</strong> De ${this.escapeHtml(item.idade_minima || 0)} a ${this.escapeHtml(item.idade_maxima || 131)} anos</p>
                  <p class="oci-cid-title"><strong>CIDs Aceitos:</strong></p>
                  <div class="oci-cid-lista">${cidsHtml}</div>
                </div>
                <div class="row-actions">
                  <button class="action-btn flip-btn" type="button" data-flip-card aria-label="Voltar para o cartão da OCI">← Voltar</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    },

    renderNumeracoesTable(state, filters = {}) {
      const tbody = document.getElementById('table-numeracoes');
      if (!tbody) return;

      const query = String(filters.q || '').trim().toLowerCase();
      const itens = Array.isArray(state.numeracoes_apac?.lista) ? state.numeracoes_apac.lista : [];
      const rows = itens
        .filter((item) => {
          if (!query) return true;
          return String(item).toLowerCase().includes(query) || this.formatApac(item).toLowerCase().includes(query);
        })
        .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { sensitivity: 'base' }));

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="3" class="empty-state">Sem numerações disponíveis.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map((item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${this.escapeHtml(this.formatApac(item))}</td>
          <td>
            <div class="row-actions">
              <button class="action-btn delete" type="button" data-delete="numeracao" data-id="${this.escapeHtml(item)}">Excluir</button>
            </div>
          </td>
        </tr>
      `).join('');
    },

    formatDateInput(value) {
      if (!value && value !== 0) return '';
      if (value instanceof Date) {
        return !Number.isNaN(value.getTime()) ? value.toISOString().slice(0, 10) : '';
      }
      const raw = String(value).trim();
      if (!raw) return '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(raw)) {
        const [dia, mes, ano] = raw.split('/');
        return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
      }
      if (/^\d+(?:\.\d+)?$/.test(raw)) {
        const numeric = Number(raw);
        const date = new Date((numeric - (25567 + 2)) * 86400 * 1000);
        return !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : '';
      }
      return raw;
    },

    renderRemessaTable(state, filter = 'all') {
      const tbody = document.getElementById('table-remessa');
      if (!tbody) return;

      this.estadoRemessa = state;
      this.filtroRemessa = filter;
      const baseRows = Array.isArray(state.remessaRows) ? state.remessaRows : [];
      const pendenciasResumo = Object.create(null);
      baseRows.forEach((row) => {
        if (Array.isArray(row._pendencias)) {
          row._pendencias.forEach((pendencia) => {
            pendenciasResumo[pendencia] = (pendenciasResumo[pendencia] || 0) + 1;
          });
        }
      });
      const tagsHtml = Object.keys(pendenciasResumo).map((pendencia) => {
        const isActive = this.filtroErroAtivo === pendencia;
        const bg = isActive ? '#ef4444' : '#7f1d1d';
        const border = isActive ? 'border: 2px solid white;' : '';
        return `<span class="erro-tag" data-error-filter="${this.escapeHtml(pendencia)}" role="button" tabindex="0" style="background:${bg}; color:white; padding:4px 8px; border-radius:12px; font-size:12px; cursor:pointer; margin-right:5px; font-weight:bold; ${border}">🔴 ${pendenciasResumo[pendencia]}x ${this.escapeHtml(pendencia)}</span>`;
      }).join('');
      const btnLimpar = this.filtroErroAtivo
        ? '<span data-error-filter="" role="button" tabindex="0" style="margin-left:10px; cursor:pointer; color:#ef4444; font-size:12px; text-decoration:underline;">Limpar Filtro</span>'
        : '';
      const tagsContainer = tagsHtml || btnLimpar
        ? `<div id="remessa-audit-filters" style="padding:10px; background:#450a0a; border-radius:6px; margin-bottom:10px; display:flex; align-items:center; flex-wrap:wrap;">${tagsHtml} ${btnLimpar}</div>`
        : '';
      const table = tbody.closest('table');
      if (table) {
        let auditPanel = table.parentElement.querySelector('#remessa-audit-filters');
        if (!auditPanel && tagsContainer) {
          auditPanel = document.createElement('div');
          auditPanel.id = 'remessa-audit-filters';
          table.parentElement.insertBefore(auditPanel, table);
        }
        if (auditPanel) auditPanel.outerHTML = tagsContainer || '<div id="remessa-audit-filters" hidden></div>';
      }

      const rows = baseRows.filter((row) => {
        if (filter === 'valid') return row.status === 'valid';
        if (filter === 'alert') return row.status === 'warning' || row.status === 'invalid';
        if (filter === 'CARDIOLOGIA' || filter === 'ORTOPEDIA' || filter === 'ORTOPEDIA_USG' || filter === 'RISCO_CIRURGICO') return row.oci === filter;
        return true;
      }).filter((row) => (
        !this.filtroErroAtivo ||
        (Array.isArray(row._pendencias) && row._pendencias.includes(this.filtroErroAtivo))
      ));

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="9" class="empty-state">Nenhum paciente carregado para conferência.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map((row) => {
        const statusClass = row.status === 'valid' ? 'valid' : (row.status === 'invalid' ? 'invalid' : 'warning');
        const rowClass = row.status === 'invalid' ? 'row-invalid' : '';
        const valida = row.status === 'valid';
        const statusIcon = valida
          ? '<span class="status-icon success" style="padding: 4px 10px; border-radius: 20px; background: rgba(16, 185, 129, 0.2); color: #10b981;">✓ Válido</span>'
          : `<span class="status-icon error" style="padding: 4px 10px; border-radius: 20px; background: rgba(239, 68, 68, 0.2); color: #ef4444;" title="${this.escapeHtml(Array.isArray(row._pendencias) && row._pendencias.length ? row._pendencias.join('\n') : 'Pendente')}">⚠ ${this.escapeHtml(row._pendencias?.[0] || 'Pendente')}</span>`;
        const linhaStyle = valida ? '' : 'background-color: rgba(239, 68, 68, 0.05);';

        return `
          <tr class="${rowClass}" style="${linhaStyle}">
            <td><input type="checkbox" class="row-checkbox" data-row-id="${row.id}" ${row.selected ? 'checked' : ''} /></td>
            <td>${this.escapeHtml(row.nome || '—')}</td>
            <td>${this.escapeHtml(row.cpf || '—')}</td>
            <td>${this.escapeHtml((row.oci || '—'))}</td>
            <td>${this.escapeHtml(row.medico_solicitante || '—')}</td>
            <td>${this.escapeHtml(row.unidade_solicitante || '—')}</td>
            <td>${this.escapeHtml(row.exame || '—')}</td>
            <td><span class="status-badge ${statusClass}">${statusIcon}</span></td>
            <td>
              <button type="button" class="action-btn" data-remessa-edit="true" data-row-id="${row.id}">Conferir / Editar</button>
            </td>
          </tr>
        `;
      }).join('');

      const master = document.getElementById('master-checkbox');
      if (master) {
        master.checked = rows.length > 0 && rows.every((item) => item.selected);
      }
    },

    formatApac(value) {
      const clean = String(value || '').replace(/[^0-9]/g, '');
      if (!clean) return '—';
      if (clean.length === 13) {
        return `${clean.slice(0, 12)}-${clean.slice(12)}`;
      }
      return clean;
    },

    escapeHtml(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\"/g, '&quot;')
        .replace(/'/g, '&#039;');
    },

    atualizarSelectExames(tipoOci, exameAtual = '', examesCatalogo = []) {
      const select = document.getElementById('modal-select-exame');
      if (!select) return;

      select.innerHTML = '';

      if (tipoOci === 'ORTOPEDIA_USG') {
        const opt = document.createElement('option');
        opt.value = '0205020062 ULTRASSONOGRAFIA DE ARTICULACAO';
        opt.textContent = '0205020062 — ULTRASSONOGRAFIA DE ARTICULACAO';
        opt.selected = true;
        select.appendChild(opt);
        return;
      }

      if (tipoOci === 'CARDIOLOGIA' || tipoOci === 'RISCO_CIRURGICO') {
        const opt = document.createElement('option');
        opt.value = '0211020036 ELETROCARDIOGRAMA';
        opt.textContent = '0211020036 — ELETROCARDIOGRAMA (ECG)';
        opt.selected = true;
        select.appendChild(opt);
        return;
      }

      if (tipoOci === 'ORTOPEDIA') {
        const lista = Array.isArray(examesCatalogo) && examesCatalogo.length
          ? examesCatalogo
          : (window.GestorOCI?.defaultState?.exames_ortopedia || []);

        const exameAtualLimpo = String(exameAtual || '').trim().toUpperCase();

        lista.forEach((item) => {
          const opt = document.createElement('option');
          const valorFormatado = `${item.cod} ${item.nome}`;
          opt.value = valorFormatado;
          opt.textContent = `${item.cod} — ${item.nome}`;

          if (
            exameAtualLimpo &&
            (exameAtualLimpo.includes(item.cod) ||
             item.nome.toUpperCase().includes(exameAtualLimpo) ||
             exameAtualLimpo.includes(item.nome.toUpperCase()))
          ) {
            opt.selected = true;
          }
          select.appendChild(opt);
        });

        if (!select.value && select.options.length) {
          select.options[0].selected = true;
        }
      }
    },

    preencherSelectCadastro(selectId, items, valueKey, labelKey, currentValue = '', emptyLabel = 'Selecione uma opção') {
      const select = document.getElementById(selectId);
      if (!select) return;

      const ehMedico = selectId === 'conf-med-sol' || selectId === 'conf-med-exec';
      const current = ehMedico ? limparNomeMedico(currentValue) : String(currentValue || '').trim();
      const currentUpper = current.toUpperCase();
      const sortedItems = (Array.isArray(items) ? [...items] : [])
        .filter((item) => String(item?.[valueKey] || '').trim())
        .sort((a, b) => String(a?.[labelKey] || '').localeCompare(String(b?.[labelKey] || ''), 'pt-BR', { sensitivity: 'base' }));

      select.innerHTML = `<option value="">-- ${this.escapeHtml(emptyLabel)} --</option>`;

      let valorExisteNoCatalogo = false;

      sortedItems.forEach((item) => {
        const value = String(item[valueKey] || '').trim();
        const label = String(item[labelKey] || value).trim();
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        const valueComparavel = ehMedico ? limparNomeMedico(value).toUpperCase() : value.toUpperCase();
        const labelComparavel = ehMedico ? limparNomeMedico(label).toUpperCase() : label.toUpperCase();

        if (currentUpper && (valueComparavel === currentUpper || labelComparavel === currentUpper)) {
          option.selected = true;
          valorExisteNoCatalogo = true;
        }
        select.appendChild(option);
      });

      if (current && !valorExisteNoCatalogo) {
        const warningOption = document.createElement('option');
        warningOption.value = current;
        warningOption.textContent = `⚠️ ${current} (NÃO CADASTRADO)`;
        warningOption.selected = true;
        select.prepend(warningOption);
      }
    },

    fillRemessaForm(row, appState = {}) {
      const form = document.getElementById('remessa-form');
      if (!form) return;

      const ociValor = row.is_manual && !row.oci ? '' : (row.oci || row.especialidade || 'CARDIOLOGIA');
      const endereco = row.endereco || row.rua || '';
      const racaCorLegada = String(row.raca_cor || '').trim().toUpperCase();
      const raca = row.raca || ({
        BRANCA: '01',
        BRANCO: '01',
        PRETA: '02',
        NEGRA: '02',
        PARDA: '03',
        AMARELA: '04',
        INDIGENA: '05',
        'INDÍGENA': '05'
      }[racaCorLegada] || (['01', '02', '03', '04', '05', '99'].includes(racaCorLegada) ? racaCorLegada : '99'));

      const assignments = {
        nome: row.nome || '',
        cpf: row.cpf || '',
        data_nascimento: this.formatDateInput(row.data_nascimento),
        mae: row.mae || '',
        contato: row.contato || row.contato_1 || '',
        endereco,
        numero: row.numero || row.nro || '',
        bairro: row.bairro || '',
        municipio: row.municipio || 'FRANCA',
        uf: row.uf || 'SP',
        sexo: row.sexo || 'M',
        raca,
        cep: row.cep || '',
        cid: row.cid || '',
        oci: ociValor,
        data_exame: this.formatDateInput(row.data_exame),
        data_inicial: this.formatDateInput(row.data_inicio || row.data_inicial),
        data_final: this.formatDateInput(row.data_fim || row.data_final),
        numeracao_apac: row.numeracao_apac || '',
        status: row.status === 'valid' ? 'valid' : 'warning',
        observacoes: row.observacoes || ''
      };

      this.preencherSelectOci(ociValor);
      row.oci_original = row.oci;
      this.remessaRowAtual = row;
      this.atualizarCarrinhoOci(row);

      Object.entries(assignments).forEach(([name, value]) => {
        const field = Array.from(form.elements).find((element) => element.name === name);
        if (field) {
          field.value = value ?? '';
        }
      });
      const cidField = document.getElementById('conf-cid');
      if (cidField) cidField.value = row.cid_principal || row.cid || '';

      this.preencherSelectCadastro('conf-med-sol', appState.medicos, 'nome_completo', 'nome_completo', row.medico_solicitante, 'Selecione o médico solicitante');
      this.preencherSelectCadastro('conf-med-exec', appState.medicos, 'nome_completo', 'nome_completo', row.medico_executante, 'Selecione o médico executante');
      this.preencherSelectCadastro('conf-uni-sol', appState.estabelecimentos, 'nome_fantasia', 'nome_fantasia', row.unidade_solicitante, 'Selecione a unidade solicitante');
      this.preencherSelectCadastro('conf-uni-exec', appState.estabelecimentos, 'nome_fantasia', 'nome_fantasia', row.unidade_executante, 'Selecione a unidade executante');
      this.preencherSelectCadastro('conf-uni-exame', appState.estabelecimentos, 'nome_fantasia', 'nome_fantasia', row.unidade_exame, 'Mesma unidade executante / Não terceirizado');
      this.verificarBloqueioUnidadeTerceirizada();
    },

    renderAll(state) {
      this.currentState = state;
      this.renderStats(state);
      this.renderSummary(state);
      this.renderMedicosTable(state, { q: document.getElementById('search-medicos')?.value || '' });
      this.renderEstabelecimentosTable(state, { q: document.getElementById('search-estabelecimentos')?.value || '' });
      this.renderCatalogo(state, { q: document.getElementById('search-procedimentos')?.value || '' });
      this.renderExamesTable(state, { q: document.getElementById('search-exames')?.value || '' });
      this.renderNumeracoesTable(state, { q: document.getElementById('search-numeracoes')?.value || '' });
      this.renderRemessaTable(state, state.remessaFilter || 'all');
      this.renderRemessaConfig(state);
      this.renderHistoricoRemessas(state);
      this.popularDatalistSigtap();
    },

    renderRemessaConfig(state) {
      const config = state.remessaConfig || {};
      const competencia = document.getElementById('remessa-competencia');
      const versao = document.getElementById('remessa-versao');
      const orgao = document.getElementById('remessa-orgao');
      const sigla = document.getElementById('remessa-sigla');
      const cnpj = document.getElementById('remessa-cnpj');
      const auditor = document.getElementById('remessa-medico-auditor');
      const selecionados = Array.isArray(state.remessaRows) ? state.remessaRows.filter((row) => row.selected).length : 0;
      if (competencia) competencia.value = config.competencia || new Date().toISOString().slice(0, 7).replace('-', '');
      if (versao) versao.value = config.versao || '04.01';
      if (orgao) orgao.value = config.orgaoOrigem || 'SECRETARIA MUNICIPAL DE SAUDE';
      if (sigla) sigla.value = config.sigla || 'SECRET';
      if (cnpj) cnpj.value = config.cnpj || '47970769000104';
      if (auditor) {
        const medicos = (Array.isArray(state.medicos) ? [...state.medicos] : [])
          .filter((item) => String(item.cbo || '').replace(/\D/g, '').length === 6)
          .sort((a, b) => (a.nome_completo || '').localeCompare(b.nome_completo || '', 'pt-BR', { sensitivity: 'base' }));

        auditor.innerHTML = '<option value="">-- Selecione o médico autorizador --</option>' + medicos
          .map((item) => `<option value="${this.escapeHtml(item.id)}" ${String(config.medicoAuditor || '').toUpperCase() === String(item.id).toUpperCase() ? 'selected' : ''}>${this.escapeHtml(item.nome_completo || '')}</option>`)
          .join('');
      }

      const totalEl = document.getElementById('remessa-total-apacs');
      if (totalEl) totalEl.textContent = String(selecionados);
    },

    renderHistoricoRemessas(state) {
      const tbody = document.getElementById('table-historico-remessas');
      if (!tbody) return;
      const historico = Array.isArray(state.historico_remessas) ? state.historico_remessas : [];
      if (!historico.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Nenhuma remessa gerada ainda.</td></tr>';
        return;
      }

      tbody.innerHTML = historico.map((item) => `
        <tr>
          <td>${this.escapeHtml(item.dataHora || '')}</td>
          <td>${this.escapeHtml(item.competencia || '')}</td>
          <td>${this.escapeHtml(String(item.total || 0))}</td>
          <td>
            <button class="action-btn delete" type="button" data-devolver-remessa="true" data-id="${this.escapeHtml(item.id || '')}">Devolver Numerações ao Estoque</button>
          </td>
        </tr>
      `).join('');
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    ui.initTabs();
  });

  global.GestorOCI = global.GestorOCI || {};
  global.GestorOCI.UI = ui;
})(window);