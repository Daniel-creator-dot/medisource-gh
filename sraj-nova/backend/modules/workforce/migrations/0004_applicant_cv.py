from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("workforce", "0003_applicant"),
    ]

    operations = [
        migrations.AddField(model_name="applicant", name="email", field=models.EmailField(blank=True)),
        migrations.AddField(model_name="applicant", name="cv_filename", field=models.CharField(blank=True, max_length=180)),
        migrations.AddField(model_name="applicant", name="cv_content_type", field=models.CharField(blank=True, max_length=80)),
        migrations.AddField(model_name="applicant", name="cv_file", field=models.BinaryField(blank=True, null=True)),
    ]
