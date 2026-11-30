// The dashboard slot has no counterpart for the signed-out recovery routes
// under @login (forgot-password, reset-password); without a default Next
// would 404 them on a hard load.
export default function DashboardDefault() {
  return null
}
