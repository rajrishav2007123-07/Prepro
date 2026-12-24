import "./globals.css";
export const metadata = { title: "eTech Admin" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" />
      </head>
      <body><header><a href="/">eTech Admin</a></header><main>{children}</main></body>
    </html>
  );
}
