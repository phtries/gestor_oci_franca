(function (global) {
  const ui = {
    initTabs() {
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
          const haystack = `${item.tipo_oci || ''} ${item.cod_principal || ''} ${item.nome_oci || ''}`.toLowerCase();
          return haystack.includes(query);
        })
        .sort((a, b) => (a.nome_oci || '').localeCompare(b.nome_oci || '', 'pt-BR', { sensitivity: 'base' }));

      if (!items.length) {
        container.innerHTML = '<div class="empty-state">Nenhum procedimento encontrado.</div>';
        return;
      }

      container.innerHTML = items.map((item) => `
        <article class="oci-card">
          <header>
            <h4>${this.escapeHtml(item.nome_oci || item.tipo_oci || 'OCI')}</h4>
            <span class="oci-tag">${this.escapeHtml(item.tipo_oci || '')}</span>
          </header>
          <div class="oci-meta">
            <div><strong>Código:</strong> ${this.escapeHtml(item.cod_principal || '')}</div>
          </div>
          <ul class="oci-rules">
            ${(item.procedimentos_secundarios || []).map((secondary) => `
              <li>
                <strong>${this.escapeHtml(secondary.cod_procedimento || '')}</strong> — ${this.escapeHtml(secondary.nome_procedimento || '')}
                <div>Qtd padrão: ${secondary.qtd_padrao || 0}</div>
              </li>
            `).join('') || '<li>Sem procedimentos secundários.</li>'}
          </ul>
          <div class="row-actions">
            <button class="action-btn" type="button" data-edit="procedimento" data-id="${item.id}">Editar</button>
            <button class="action-btn delete" type="button" data-delete="procedimento" data-id="${item.id}">Excluir</button>
          </div>
        </article>
      `).join('');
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

      const baseRows = Array.isArray(state.remessaRows) ? state.remessaRows : [];
      const rows = baseRows.filter((row) => {
        if (filter === 'valid') return row.status === 'valid';
        if (filter === 'alert') return row.status === 'warning' || row.status === 'invalid';
        if (filter === 'CARDIOLOGIA' || filter === 'ORTOPEDIA' || filter === 'RISCO_CIRURGICO') return row.oci === filter;
        return true;
      });

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="9" class="empty-state">Nenhum paciente carregado para conferência.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map((row) => {
        const statusLabel = row.status === 'valid' ? 'Válido' : (row.status === 'invalid' ? 'Cadastro inválido' : 'Atenção');
        const statusClass = row.status === 'valid' ? 'valid' : (row.status === 'invalid' ? 'invalid' : 'warning');
        const rowClass = row.status === 'invalid' ? 'row-invalid' : '';

        return `
          <tr class="${rowClass}">
            <td><input type="checkbox" class="row-checkbox" data-row-id="${row.id}" ${row.selected ? 'checked' : ''} /></td>
            <td>${this.escapeHtml(row.nome || '—')}</td>
            <td>${this.escapeHtml(row.cpf || '—')}</td>
            <td>${this.escapeHtml((row.oci || '—'))}</td>
            <td>${this.escapeHtml(row.medico_solicitante || '—')}</td>
            <td>${this.escapeHtml(row.unidade_solicitante || '—')}</td>
            <td>${this.escapeHtml(row.exame || '—')}</td>
            <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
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

      const current = String(currentValue || '').trim();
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
        
        if (currentUpper && value.toUpperCase() === currentUpper) {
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

      const ociValor = row.oci || row.especialidade || 'CARDIOLOGIA';

      const assignments = {
        nome: row.nome || '',
        cpf: row.cpf || '',
        data_nascimento: this.formatDateInput(row.data_nascimento),
        sexo: row.sexo || '',
        raca_cor: row.raca_cor || '',
        mae: row.mae || '',
        rua: row.rua || '',
        nro: row.nro || '',
        bairro: row.bairro || '',
        cep: row.cep || '',
        contato_1: row.contato_1 || '',
        cid: row.cid || '',
        oci: ociValor,
        data_exame: this.formatDateInput(row.data_exame),
        data_inicial: this.formatDateInput(row.data_inicio || row.data_inicial),
        data_final: this.formatDateInput(row.data_fim || row.data_final),
        numeracao_apac: row.numeracao_apac || '',
        status: row.status === 'valid' ? 'valid' : 'warning',
        observacoes: row.observacoes || ''
      };

      Object.entries(assignments).forEach(([name, value]) => {
        const field = Array.from(form.elements).find((element) => element.name === name);
        if (field) {
          field.value = value ?? '';
        }
      });

      this.atualizarSelectExames(ociValor, row.exame, appState.exames_ortopedia);
      this.preencherSelectCadastro('modal-select-medico-solicitante', appState.medicos, 'nome_completo', 'nome_completo', row.medico_solicitante, 'Selecione o médico solicitante');
      this.preencherSelectCadastro('modal-select-medico-executante', appState.medicos, 'nome_completo', 'nome_completo', row.medico_executante, 'Selecione o médico executante');
      this.preencherSelectCadastro('modal-select-unidade-solicitante', appState.estabelecimentos, 'nome_fantasia', 'nome_fantasia', row.unidade_solicitante, 'Selecione a unidade solicitante');
      this.preencherSelectCadastro('modal-select-unidade-executante', appState.estabelecimentos, 'nome_fantasia', 'nome_fantasia', row.unidade_executante, 'Selecione a unidade executante');
      this.preencherSelectCadastro('modal-select-unidade-exame', appState.estabelecimentos, 'nome_fantasia', 'nome_fantasia', row.unidade_exame, 'Mesma unidade executante / Não terceirizado');
    },

    renderAll(state) {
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