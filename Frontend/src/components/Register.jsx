import React from "react";
import CircularProgress from "@mui/material/CircularProgress";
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
        fallback={<CircularProgress aria-label="Loading" />}
      />
    </AuthLayout>
  );
}

export default Register;
