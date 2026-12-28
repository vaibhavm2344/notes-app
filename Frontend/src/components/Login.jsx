import React from "react";
import CircularProgress from "@mui/material/CircularProgress";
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
        fallback={<CircularProgress aria-label="Loading" />}
      />
    </AuthLayout>
  );
}

export default Login;
