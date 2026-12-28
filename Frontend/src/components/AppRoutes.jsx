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
      {/* One App for all lists and notes, so a list is still there after a note
          is closed. App reads the address to know what to show. */}
      <Route element={<AuthSwitch signedIn={<App />} signedOut={<Navigate to="/login" replace />} />}>
        <Route path="/" element={null} />
        <Route path="/pinned" element={null} />
        <Route path="/archive" element={null} />
        <Route path="/trash" element={null} />
        <Route path="/label/:labelId" element={null} />
        <Route path="/folder/:folderId" element={null} />
        <Route path="/note/:noteId" element={null} />
      </Route>
      {/* "/*" lets Clerk use sub-pages such as /login/factor-one. */}
      <Route path="/login/*" element={<AuthSwitch signedIn={home} signedOut={<Login />} />} />
      <Route path="/register/*" element={<AuthSwitch signedIn={home} signedOut={<Register />} />} />
      <Route path="*" element={home} />
    </Routes>
  );
}

export default AppRoutes;
