(function (global) {

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAglnVvzXmYPucYgavKt3TuoeXSBIaCOeU",
  authDomain: "gestor-oci.firebaseapp.com",
  databaseURL: "https://gestor-oci-default-rtdb.firebaseio.com",
  projectId: "gestor-oci",
  storageBucket: "gestor-oci.firebasestorage.app",
  messagingSenderId: "491438623948",
  appId: "1:491438623948:web:61dde70416df44afb68669"
};

  const adapter = {
    db: null,

    init() {
      try {
        if (!firebase.apps.length) {
          firebase.initializeApp(FIREBASE_CONFIG);
        }
        this.db = firebase.database();
        console.log("Firebase Inicializado com Sucesso");
        return true;
      } catch (error) {
        console.error("Erro ao inicializar Firebase:", error);
        return false;
      }
    },

async save(state) {
      if (!this.db) return false;
      try {
        const payload = {
          medicos: state.medicos || [],
          estabelecimentos: state.estabelecimentos || [],
          procedimentos_oci: state.procedimentos_oci || [],
          exames_ortopedia: state.exames_ortopedia || [],
          numeracoes_apac: state.numeracoes_apac || { lista: [] }
        };
        await this.db.ref('gestor_oci_catalogo').set(payload);
        return true;
      } catch (error) {
        console.error("Erro ao salvar no Firebase:", error);
        return false;
      }
    },

    async load() {
      if (!this.db) return null;
      try {
        const snapshot = await this.db.ref('gestor_oci_catalogo').once('value');
        return snapshot.val();
      } catch (error) {
        console.error("Erro ao carregar do Firebase:", error);
        return null;
      }
    }
  };

  global.GestorOCIFirebaseAdapter = adapter;
})(window);