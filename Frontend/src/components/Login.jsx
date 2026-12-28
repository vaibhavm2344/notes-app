import React from "react";
import { SignIn } from "@clerk/react";
import AuthLayout from "./AuthLayout";

function Login() {
  return (
    <AuthLayout>
      <SignIn
        routing="path"
        path="/login"
        signUpUrl="/register"
        fallbackRedirectUrl="/"
        fallback={<span className="auth-spinner large" role="status" aria-label="Loading" />}
      />
    </AuthLayout>
  );
}

export default Login;
