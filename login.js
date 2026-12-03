const loginForm = document.getElementById('loginForm');
loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = document.getElementById('submit');
  const message = document.getElementById('message');
  button.disabled = true;
  message.textContent = '';
  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email: document.getElementById('email').value.trim(),
      password: document.getElementById('password').value
    });
    if (error) throw error;
    location.replace('index.html');
  } catch (error) {
    message.textContent = 'No se pudo iniciar sesión: ' + error.message;
  } finally { button.disabled = false; }
});