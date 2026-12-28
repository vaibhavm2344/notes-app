import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Show } from "@clerk/react";
import App from "./App";
import Login from "./Login";
import Register from "./Register";

// Shows one page to signed-in users and another to everyone else.
function AuthSwitch({ signedIn, signedOut }) {
  return (
    <>
      <Show when="signed-in">{signedIn}</Show>
      <Show when="signed-out">{signedOut}</Show>
    </>
  );
}

const home = <Navigate to="/" replace />;

function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={<AuthSwitch signedIn={<App />} signedOut={<Navigate to="/login" replace />} />}
      />
      {/* "/*" lets Clerk use sub-pages such as /login/factor-one. */}
      <Route path="/login/*" element={<AuthSwitch signedIn={home} signedOut={<Login />} />} />
      <Route path="/register/*" element={<AuthSwitch signedIn={home} signedOut={<Register />} />} />
      <Route path="*" element={home} />
    </Routes>
  );
}

export default AppRoutes;
