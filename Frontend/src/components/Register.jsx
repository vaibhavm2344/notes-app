import React from "react";
import { SignUp } from "@clerk/react";
import AuthLayout from "./AuthLayout";

function Register() {
  return (
    <AuthLayout>
      <SignUp
        routing="path"
        path="/register"
        signInUrl="/login"
        fallbackRedirectUrl="/"
        fallback={<span className="auth-spinner large" role="status" aria-label="Loading" />}
      />
    </AuthLayout>
  );
}

export default Register;
