(async () => {
  const fail = () => location.replace('login.html');
  try {
    const { data, error } = await supabaseClient.auth.getUser();
    if (error || !data.user) return fail();
    const { data: profile, error: profileError } = await supabaseClient.from('usuarios').select('rol,activo').eq('id',data.user.id).single();
    if (profileError || !profile?.activo || profile.rol !== 'administrador') {
      await supabaseClient.auth.signOut();
      document.getElementById('authStatus').textContent = 'Acceso no disponible. Esta versión de prueba requiere un administrador activo.';
      return;
    }
    document.getElementById('logout').onclick = async () => {
      document.body.style.visibility = 'hidden';
      const {error} = await supabaseClient.auth.signOut();
      if (error) { document.body.style.visibility = ''; alert('No se pudo cerrar sesión.'); return; }
      fail();
    };
    for (const src of ['reports.js','scanner.js','photo.js','app.js']) {
      await new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = src; script.onload = resolve; script.onerror = reject;
        document.body.appendChild(script);
      });
    }
    document.getElementById('authStatus').remove();
    document.getElementById('inventory').style.display = 'contents';
    supabaseClient.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { document.body.style.visibility = 'hidden'; fail(); }
    });
  } catch (error) {
    document.getElementById('authStatus').textContent = 'No se pudo verificar el acceso. Recarga la página o vuelve a iniciar sesión.';
  }
})();