"""Dashboard summary and recent activity integration tests."""

from tests.conftest import register_and_login


def test_dashboard_summary_and_activity_reflect_real_database_state(client):
    register_and_login(client)

    # Initial empty state
    empty_summary = client.get("/api/dashboard/summary")
    assert empty_summary.status_code == 200
    s_data = empty_summary.json()
    assert s_data["total_datasets"] == 0
    assert s_data["total_records"] == 0
    assert s_data["latest_dataset"] is None

    # Upload a dataset
    csv_data = b"src_ip,dst_ip,bytes,label\n10.0.0.1,10.0.0.2,500,BENIGN\n10.0.0.3,10.0.0.4,1200,DDoS\n"
    up_res = client.post(
        "/api/datasets/upload",
        files={"file": ("traffic_test.csv", csv_data, "text/csv")},
    )
    assert up_res.status_code == 201

    updated_summary = client.get("/api/dashboard/summary")
    assert updated_summary.status_code == 200
    u_data = updated_summary.json()
    assert u_data["total_datasets"] == 1
    assert u_data["total_records"] == 2
    assert u_data["valid_datasets_count"] == 1
    assert u_data["latest_dataset"]["original_filename"] == "traffic_test.csv"

    activity_res = client.get("/api/dashboard/recent-activity?limit=10")
    assert activity_res.status_code == 200
    actions = [item["action"] for item in activity_res.json()["items"]]
    assert "USER_REGISTERED" in actions
    assert "USER_LOGIN" in actions
    assert "DATASET_UPLOADED" in actions
