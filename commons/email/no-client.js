/* /email/ (DIG-b2, contract row 1): stands where the other pages load the Supabase client. With the real one, a phone whose
   sign-in has run out would renew it as soon as the page opens, and here nothing may be called before a press. */
var supabase = { createClient: function(){
  return { auth: { onAuthStateChange: function(){} }, rpc: function(){ return Promise.reject(new Error("no client on this page")); } };
} };
